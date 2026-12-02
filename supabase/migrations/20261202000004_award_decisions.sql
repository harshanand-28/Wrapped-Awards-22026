-- Host decisions are stored on the award so generation is reproducible:
--   host_selection: {"nomineeIds": [...], "winnerIds": [...]}  (honorary awards)
--   override:       {"winnerKeys": ["<id>" | "<id>+<id>"], "reason": "...", "by": uuid, "at": ts}
alter table public.award_categories
  add column host_selection jsonb,
  add column override jsonb,
  add constraint host_selection_shape check (host_selection is null or jsonb_typeof(host_selection) = 'object'),
  add constraint override_shape check (override is null or (jsonb_typeof(override) = 'object' and char_length(coalesce(override ->> 'reason', '')) >= 3));
