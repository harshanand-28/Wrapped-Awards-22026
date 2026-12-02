-- The Wrapped Awards 2026 — core schema
--
-- Security model (see docs/ARCHITECTURE.md):
--   * Signed-in users (including anonymous participant sessions) receive SELECT-only
--     access, scoped by Row Level Security.
--   * There are deliberately NO insert/update/delete policies. Every mutation goes
--     through server code that authenticates the caller, validates input and writes
--     with the service role. The public anon key therefore cannot be used to write.
--   * Unpublished nominations/winners are invisible to participants until revealed.

-- ---------------------------------------------------------------------------
-- Utilities
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 40), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. Ceremonies
-- ---------------------------------------------------------------------------
create table public.ceremonies (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 6 and 80),
  name text not null check (char_length(name) between 3 and 80),
  description text check (description is null or char_length(description) <= 280),
  edition int not null default 2026 check (edition between 2015 and 2100),
  mode text not null default 'both' check (mode in ('live', 'self_paced', 'both')),
  capacity int not null default 20 check (capacity between 2 and 20),
  min_participants int not null default 2 check (min_participants >= 2),
  scheduled_at timestamptz,
  submission_deadline timestamptz,
  welcome_message text check (welcome_message is null or char_length(welcome_message) <= 400),
  results_visibility text not null default 'link' check (results_visibility in ('link', 'public')),
  results_share_key text not null check (char_length(results_share_key) >= 24),
  show_profiles boolean not null default true,
  show_nominations_early boolean not null default false,
  allow_self_reported boolean not null default true,
  old_soul_cutoff_year int not null default 2000 check (old_soul_cutoff_year between 1950 and 2030),
  is_demo boolean not null default false,
  submissions_locked_at timestamptz,
  awards_generated_at timestamptz,
  awards_locked_at timestamptz,
  results_published_at timestamptz,
  live_started_at timestamptz,
  live_ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint min_le_capacity check (min_participants <= capacity)
);

create index ceremonies_host_id_idx on public.ceremonies (host_id);

create trigger ceremonies_updated_at before update on public.ceremonies
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Participants
-- ---------------------------------------------------------------------------
create table public.participants (
  id uuid primary key default gen_random_uuid(),
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 40),
  is_host boolean not null default false,
  consented_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ceremony_id, user_id)
);

create unique index participants_ceremony_name_uidx
  on public.participants (ceremony_id, lower(trim(display_name)));
create index participants_user_id_idx on public.participants (user_id);

create trigger participants_updated_at before update on public.participants
  for each row execute function public.set_updated_at();

-- Enforce the ceremony capacity atomically (row lock on the ceremony).
create or replace function public.enforce_participant_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_capacity int;
  v_count int;
begin
  select capacity into v_capacity
  from public.ceremonies
  where id = new.ceremony_id
  for update;

  select count(*) into v_count
  from public.participants
  where ceremony_id = new.ceremony_id;

  if v_count >= v_capacity then
    raise exception 'ceremony_full' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger participants_capacity before insert on public.participants
  for each row execute function public.enforce_participant_capacity();

-- ---------------------------------------------------------------------------
-- 4. Submissions (one active submission per participant)
-- ---------------------------------------------------------------------------
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null unique references public.participants (id) on delete cascade,
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  method text not null check (method in ('link', 'screenshot', 'manual')),
  source_url text check (source_url is null or char_length(source_url) <= 300),
  wrapped_year int not null check (wrapped_year between 2015 and 2100),
  -- Scalar statistics. Each entry: {"value": ..., "source": ..., "confidence": 0..1}
  -- Validated by lib/validation/submission.ts. Missing keys mean "not available".
  stats jsonb not null default '{}'::jsonb check (jsonb_typeof(stats) = 'object'),
  unavailable_fields text[] not null default '{}',
  validation_warnings text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'submitted')),
  submitted_at timestamptz,
  host_verified_at timestamptz,
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index submissions_ceremony_id_idx on public.submissions (ceremony_id);

create trigger submissions_updated_at before update on public.submissions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5/6. Ceremony-scoped music catalogue (artists and tracks)
--      Metadata (origin, genres, release year, Bollywood flag) is contributed by
--      participants from a controlled vocabulary and can be verified by the host.
-- ---------------------------------------------------------------------------
create table public.music_artists (
  id uuid primary key default gen_random_uuid(),
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  name_key text not null check (char_length(name_key) between 1 and 120),
  origin_country text check (origin_country is null or origin_country ~ '^[A-Z]{2}$'),
  genres text[] not null default '{}',
  metadata_source text check (metadata_source is null or metadata_source in ('participant', 'host')),
  metadata_conflict boolean not null default false,
  host_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ceremony_id, name_key)
);

create trigger music_artists_updated_at before update on public.music_artists
  for each row execute function public.set_updated_at();

create table public.music_tracks (
  id uuid primary key default gen_random_uuid(),
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  artist_id uuid references public.music_artists (id) on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  title_key text not null check (char_length(title_key) between 1 and 160),
  artist_key text not null default '',
  release_year int check (release_year is null or release_year between 1900 and 2100),
  is_bollywood boolean,
  metadata_source text check (metadata_source is null or metadata_source in ('participant', 'host')),
  metadata_conflict boolean not null default false,
  host_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ceremony_id, title_key, artist_key)
);

create index music_tracks_artist_id_idx on public.music_tracks (artist_id);

create trigger music_tracks_updated_at before update on public.music_tracks
  for each row execute function public.set_updated_at();

create table public.submission_artists (
  submission_id uuid not null references public.submissions (id) on delete cascade,
  rank smallint not null check (rank between 1 and 10),
  artist_id uuid not null references public.music_artists (id) on delete cascade,
  source text not null check (source in ('user_provided', 'screenshot_confirmed', 'authorised_source', 'unverified')),
  primary key (submission_id, rank),
  unique (submission_id, artist_id)
);

create index submission_artists_artist_idx on public.submission_artists (artist_id);

create table public.submission_tracks (
  submission_id uuid not null references public.submissions (id) on delete cascade,
  rank smallint not null check (rank between 1 and 10),
  track_id uuid not null references public.music_tracks (id) on delete cascade,
  source text not null check (source in ('user_provided', 'screenshot_confirmed', 'authorised_source', 'unverified')),
  primary key (submission_id, rank),
  unique (submission_id, track_id)
);

create index submission_tracks_track_idx on public.submission_tracks (track_id);

-- ---------------------------------------------------------------------------
-- 7. Award categories (per-ceremony instances of the definitions in lib/awards)
-- ---------------------------------------------------------------------------
create table public.award_categories (
  id uuid primary key default gen_random_uuid(),
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  award_key text not null check (award_key ~ '^[a-z0-9_]{2,40}$'),
  sort_order int not null,
  enabled boolean not null default true,
  selection_mode text not null check (selection_mode in ('computed', 'host_selected', 'participant_vote')),
  status text not null default 'pending' check (status in ('pending', 'unavailable', 'nominated', 'approved')),
  unavailable_reason text,
  approved_at timestamptz,
  revealed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ceremony_id, award_key)
);

create index award_categories_ceremony_idx on public.award_categories (ceremony_id, sort_order);

create trigger award_categories_updated_at before update on public.award_categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. Nominations
-- ---------------------------------------------------------------------------
create table public.nominations (
  id uuid primary key default gen_random_uuid(),
  award_id uuid not null references public.award_categories (id) on delete cascade,
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  partner_participant_id uuid references public.participants (id) on delete cascade,
  rank int not null check (rank >= 1),
  score numeric,
  score_label text,
  stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index nominations_unique_idx on public.nominations (
  award_id, participant_id, coalesce(partner_participant_id, '00000000-0000-0000-0000-000000000000'::uuid)
);
create index nominations_ceremony_idx on public.nominations (ceremony_id);

-- ---------------------------------------------------------------------------
-- 9. Winners (one or more per award; joint winners on ties)
-- ---------------------------------------------------------------------------
create table public.winners (
  id uuid primary key default gen_random_uuid(),
  award_id uuid not null references public.award_categories (id) on delete cascade,
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  partner_participant_id uuid references public.participants (id) on delete cascade,
  commentary text not null,
  explanation text not null,
  is_joint boolean not null default false,
  is_override boolean not null default false,
  override_reason text,
  decided_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint override_needs_reason check (not is_override or char_length(coalesce(override_reason, '')) >= 3)
);

create unique index winners_unique_idx on public.winners (
  award_id, participant_id, coalesce(partner_participant_id, '00000000-0000-0000-0000-000000000000'::uuid)
);
create index winners_ceremony_idx on public.winners (ceremony_id);

-- Participant votes for participant-voted awards (one vote per voter per award)
create table public.votes (
  id uuid primary key default gen_random_uuid(),
  award_id uuid not null references public.award_categories (id) on delete cascade,
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  voter_participant_id uuid not null references public.participants (id) on delete cascade,
  nominee_participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (award_id, voter_participant_id),
  constraint no_self_vote check (voter_participant_id <> nominee_participant_id)
);

-- ---------------------------------------------------------------------------
-- 10. Live ceremony: authoritative state + event log
-- ---------------------------------------------------------------------------
create table public.ceremony_live_state (
  ceremony_id uuid primary key references public.ceremonies (id) on delete cascade,
  phase text not null default 'lobby'
    check (phase in ('lobby', 'opening', 'award_intro', 'nominees', 'drumroll', 'winner', 'finale', 'ended')),
  award_position int not null default 0 check (award_position >= 0),
  nominee_step int not null default 0 check (nominee_step >= 0),
  paused boolean not null default false,
  -- Only information that has already been revealed. Built by the server.
  payload jsonb not null default '{}'::jsonb,
  version int not null default 0,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.ceremony_events (
  id bigint generated always as identity primary key,
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  action text not null,
  from_phase text,
  to_phase text,
  award_key text,
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index ceremony_events_ceremony_idx on public.ceremony_events (ceremony_id, id);

-- Host-visible audit trail (overrides, locks, removals, publication)
create table public.audit_log (
  id bigint generated always as identity primary key,
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_ceremony_idx on public.audit_log (ceremony_id, id);

-- ---------------------------------------------------------------------------
-- 11. Invitation tokens
--     Only a SHA-256 hash is used for lookup. The group link's raw token is kept
--     (host-only) so the host can re-copy it; personal re-entry tokens are shown once.
-- ---------------------------------------------------------------------------
create table public.invitation_tokens (
  id uuid primary key default gen_random_uuid(),
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  kind text not null check (kind in ('group', 'personal')),
  participant_id uuid references public.participants (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  display_token text,
  expires_at timestamptz,
  revoked_at timestamptz,
  max_uses int check (max_uses is null or max_uses > 0),
  use_count int not null default 0,
  last_used_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint personal_has_participant check (kind = 'group' or participant_id is not null),
  constraint only_group_displays check (kind = 'group' or display_token is null)
);

create index invitation_tokens_ceremony_idx on public.invitation_tokens (ceremony_id);

-- ---------------------------------------------------------------------------
-- 12. Share cards
-- ---------------------------------------------------------------------------
create table public.share_cards (
  id uuid primary key default gen_random_uuid(),
  ceremony_id uuid not null references public.ceremonies (id) on delete cascade,
  winner_id uuid not null references public.winners (id) on delete cascade,
  award_id uuid not null references public.award_categories (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (winner_id, participant_id)
);

create index share_cards_ceremony_idx on public.share_cards (ceremony_id);

-- ---------------------------------------------------------------------------
-- Rate limiting (fixed window), callable only by the service role
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);

create or replace function public.check_rate_limit(p_bucket text, p_max int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into public.rate_limits (bucket, window_start, hits)
  values (p_bucket, v_window, 1)
  on conflict (bucket, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;

  -- opportunistic cleanup of stale windows
  delete from public.rate_limits where window_start < now() - interval '1 day';

  return v_hits <= p_max;
end;
$$;

revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;
