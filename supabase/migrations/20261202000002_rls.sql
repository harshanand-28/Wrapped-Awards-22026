-- Row Level Security: SELECT-only, least-privilege read access.
-- All writes happen server-side with the service role after explicit authorisation.

-- ---------------------------------------------------------------------------
-- Helper predicates (SECURITY DEFINER avoids recursive RLS evaluation)
-- ---------------------------------------------------------------------------
create or replace function public.is_ceremony_host(p_ceremony_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ceremonies c
    where c.id = p_ceremony_id and c.host_id = (select auth.uid())
  );
$$;

create or replace function public.is_ceremony_member(p_ceremony_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_ceremony_host(p_ceremony_id) or exists (
    select 1 from public.participants p
    where p.ceremony_id = p_ceremony_id and p.user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_submission(p_submission_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.submissions s
    join public.participants p on p.id = s.participant_id
    where s.id = p_submission_id and p.user_id = (select auth.uid())
  );
$$;

create or replace function public.can_read_submission(p_submission_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.owns_submission(p_submission_id) or exists (
    select 1 from public.submissions s
    where s.id = p_submission_id and public.is_ceremony_host(s.ceremony_id)
  );
$$;

-- Winners/explanations become visible once revealed live or once results are published.
create or replace function public.can_view_award_result(p_award_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.award_categories a
    join public.ceremonies c on c.id = a.ceremony_id
    where a.id = p_award_id
      and (
        public.is_ceremony_host(c.id)
        or (
          public.is_ceremony_member(c.id)
          and (a.revealed_at is not null or c.results_published_at is not null)
        )
      )
  );
$$;

-- Nominations may additionally be shown early if the host enabled it and approved the award.
create or replace function public.can_view_award_nominations(p_award_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_view_award_result(p_award_id) or exists (
    select 1
    from public.award_categories a
    join public.ceremonies c on c.id = a.ceremony_id
    where a.id = p_award_id
      and c.show_nominations_early
      and a.status = 'approved'
      and public.is_ceremony_member(c.id)
  );
$$;

create or replace function public.can_read_artist(p_artist_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.music_artists m
    where m.id = p_artist_id and public.is_ceremony_host(m.ceremony_id)
  ) or exists (
    select 1 from public.submission_artists sa
    where sa.artist_id = p_artist_id and public.owns_submission(sa.submission_id)
  ) or exists (
    select 1
    from public.music_tracks t
    join public.submission_tracks st on st.track_id = t.id
    where t.artist_id = p_artist_id and public.owns_submission(st.submission_id)
  );
$$;

create or replace function public.can_read_track(p_track_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.music_tracks t
    where t.id = p_track_id and public.is_ceremony_host(t.ceremony_id)
  ) or exists (
    select 1 from public.submission_tracks st
    where st.track_id = p_track_id and public.owns_submission(st.submission_id)
  );
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.ceremonies enable row level security;
alter table public.participants enable row level security;
alter table public.submissions enable row level security;
alter table public.music_artists enable row level security;
alter table public.music_tracks enable row level security;
alter table public.submission_artists enable row level security;
alter table public.submission_tracks enable row level security;
alter table public.award_categories enable row level security;
alter table public.nominations enable row level security;
alter table public.winners enable row level security;
alter table public.votes enable row level security;
alter table public.ceremony_live_state enable row level security;
alter table public.ceremony_events enable row level security;
alter table public.audit_log enable row level security;
alter table public.invitation_tokens enable row level security;
alter table public.share_cards enable row level security;
alter table public.rate_limits enable row level security;

-- The anon role (no session at all) gets nothing.
revoke all on all tables in schema public from anon;

-- Signed-in roles may only read; writes are server-side only.
revoke insert, update, delete, truncate on all tables in schema public from authenticated;

-- ---------------------------------------------------------------------------
-- Policies (SELECT only)
-- ---------------------------------------------------------------------------
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

create policy "ceremonies: members read" on public.ceremonies
  for select to authenticated using (public.is_ceremony_member(id));

create policy "participants: fellow members read" on public.participants
  for select to authenticated using (public.is_ceremony_member(ceremony_id));

create policy "submissions: owner or host read" on public.submissions
  for select to authenticated using (public.can_read_submission(id));

create policy "submission_artists: owner or host read" on public.submission_artists
  for select to authenticated using (public.can_read_submission(submission_id));

create policy "submission_tracks: owner or host read" on public.submission_tracks
  for select to authenticated using (public.can_read_submission(submission_id));

create policy "music_artists: host or referencing owner read" on public.music_artists
  for select to authenticated using (public.can_read_artist(id));

create policy "music_tracks: host or referencing owner read" on public.music_tracks
  for select to authenticated using (public.can_read_track(id));

create policy "award_categories: members read" on public.award_categories
  for select to authenticated using (public.is_ceremony_member(ceremony_id));

create policy "nominations: visible when permitted" on public.nominations
  for select to authenticated using (public.can_view_award_nominations(award_id));

create policy "winners: visible when revealed or published" on public.winners
  for select to authenticated using (public.can_view_award_result(award_id));

create policy "votes: own votes read" on public.votes
  for select to authenticated using (
    exists (
      select 1 from public.participants p
      where p.id = voter_participant_id and p.user_id = (select auth.uid())
    )
  );

create policy "live_state: members read" on public.ceremony_live_state
  for select to authenticated using (public.is_ceremony_member(ceremony_id));

create policy "ceremony_events: host read" on public.ceremony_events
  for select to authenticated using (public.is_ceremony_host(ceremony_id));

create policy "audit_log: host read" on public.audit_log
  for select to authenticated using (public.is_ceremony_host(ceremony_id));

create policy "invitation_tokens: host read" on public.invitation_tokens
  for select to authenticated using (public.is_ceremony_host(ceremony_id));

create policy "share_cards: visible with result" on public.share_cards
  for select to authenticated using (public.can_view_award_result(award_id));

-- rate_limits: no policies (service role only)

-- ---------------------------------------------------------------------------
-- Realtime: the live state row is the synchronisation signal. Clients treat a
-- change event only as a prompt to refetch authoritative state from the server.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.ceremony_live_state;
alter publication supabase_realtime add table public.ceremonies;

-- Keep the same posture for any table created by future migrations.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from authenticated;
