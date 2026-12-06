-- The app now has a single visual style; drop the per-user style choice from 008.
drop function if exists public.save_visual_style(text);
alter table public.profiles drop column if exists visual_style;
