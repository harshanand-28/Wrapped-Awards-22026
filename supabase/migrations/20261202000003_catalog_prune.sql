-- Removes catalogue rows no longer referenced by any submission, so data a
-- participant contributed disappears when they edit, leave or are removed.
create or replace function public.prune_music_catalog(p_ceremony_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.music_tracks t
  where t.ceremony_id = p_ceremony_id
    and not exists (select 1 from public.submission_tracks st where st.track_id = t.id);

  delete from public.music_artists a
  where a.ceremony_id = p_ceremony_id
    and not exists (select 1 from public.submission_artists sa where sa.artist_id = a.id)
    and not exists (select 1 from public.music_tracks t where t.artist_id = a.id);
$$;

revoke all on function public.prune_music_catalog(uuid) from public, anon, authenticated;
grant execute on function public.prune_music_catalog(uuid) to service_role;
