-- Happy Kids — capa opcional das listas existentes.
-- Execute no SQL Editor do projeto Supabase antes de publicar esta versão.
-- Preserva registros, permissões, políticas RLS e a configuração do Storage.
begin;

alter table public.gift_lists
  add column if not exists cover_image_url text,
  add column if not exists cover_image_path text;

notify pgrst, 'reload schema';

commit;
