-- Sound & music settings for the cinematic invitation.
alter table public.wedding_settings
  add column if not exists music_enabled boolean not null default true,
  add column if not exists sound_default text not null default 'on';
