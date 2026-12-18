-- The visibility sheet's Not now (spec 0043, scope S2).
--
-- Copied by hand from `supabase/schemas/`, which stays the source of truth and
-- holds the reasons in full. It adds one column the owner may update, so a
-- dismissed sheet never opens again on any device, and widens the update grant
-- by that column alone. `visibility` and `visibility_chosen_at` stay writable
-- only through `set_profile_visibility`. Proven by the pgTAP files 170 and 210.

alter table public.profiles
  add column visibility_prompt_dismissed boolean not null default false;

revoke update on table public.profiles from authenticated;
grant update (user_id, username, username_changed_at, visibility_prompt_dismissed)
  on table public.profiles to authenticated;
