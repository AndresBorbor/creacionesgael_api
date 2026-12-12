-- SOLO DESARROLLO LOCAL. No es una migración: no va a producción.
-- Supabase local lo ejecuta después de las migraciones (config.jsonc → db.seed.sql_paths),
-- en cada `supabase start` con base nueva y en cada `supabase db reset`.
--
-- Por qué: producto_imagenes.url exige https:// (migración inicial), pero el Storage
-- local entrega enlaces http://127.0.0.1:54321/storage/v1/object/public/... y el bot no
-- podría guardar la foto. Aquí se acepta además http, pero solo para el Storage local.
-- En producción sigue la regla original de la migración: solo https://.

alter table public.producto_imagenes
  drop constraint if exists producto_imagenes_url_check;

alter table public.producto_imagenes
  add constraint producto_imagenes_url_check check (
    url ~ '^https://'
    or url ~ '^http://(127\.0\.0\.1|localhost|host\.docker\.internal)(:[0-9]+)?/storage/v1/object/public/'
  );
