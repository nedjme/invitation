-- Design refresh: new theme presets (olive / terracotta / walnut accents,
-- ivory / limestone / plaster papers). The app already maps older values on
-- read, so this migration is optional; it just tidies the stored row.
alter table public.wedding_settings alter column theme_accent set default 'olive';

update public.wedding_settings
   set theme_accent = 'olive'
 where theme_accent not in ('olive', 'terracotta', 'walnut');

update public.wedding_settings
   set theme_paper = 'ivory'
 where theme_paper not in ('ivory', 'limestone', 'plaster');

-- Second partner's name order: first name Ayoub, surname Sadry.
alter table public.wedding_settings alter column partner_two set default 'Ayoub Sadry';

update public.wedding_settings
   set partner_two = 'Ayoub Sadry'
 where partner_two = 'Sadry Ayoub';
