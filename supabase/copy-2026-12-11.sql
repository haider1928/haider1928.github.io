-- Sharper home-page copy. Safe to run more than once.
update public.site_settings
set value = 'Websites for shops and cafés. Security tests for everyone else. I build it, then try to break it before anyone else does.'
where key = 'hero_subtitle';
