create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'miapoyo-delete-inactive-chats',
  '17 4 * * *',
  $$delete from public.miapoyo_chats where updated_at <= now() - interval '12 months'$$
);
