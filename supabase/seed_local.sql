-- Productos de ejemplo SOLO para desarrollo local.
-- Supabase local lo carga después de seed.sql (ver db.seed.sql_paths en config.jsonc)
-- en cada `supabase start` (base nueva) y en cada `supabase db reset`.
-- No lo ejecutes en el proyecto de producción.
--
-- Sin fotos: la web muestra un dibujo de reemplazo cuando no hay imagen. Las fotos que
-- suba el bot en local sí se guardan (ver local/fotos_http_local.sql).

insert into public.productos
  (categoria_id, nombre, descripcion, precio, stock, destacado, origen, registrado_por, whatsapp_mensaje_id)
values
  ((select id from public.categorias where slug = 'flores'),
   'Flor de fomix', 'Flor decorativa de 20 cm, color rosado', 3.50, null, true,
   'whatsapp', '593900000000', 'local-seed-1'),
  ((select id from public.categorias where slug = 'flores'),
   'Girasol grande', 'Girasol de 35 cm con tallo de alambre forrado', 5.25, 4, false,
   'whatsapp', '593900000000', 'local-seed-2'),
  ((select id from public.categorias where slug = 'decoracion-de-fiestas'),
   'Centro de mesa de cumpleaños', 'Centro de mesa con globos y nombre personalizado', 8.00, null, true,
   'admin', null, null),
  ((select id from public.categorias where slug = 'cajas-y-empaques'),
   'Caja de regalo con moño', 'Caja de cartón forrada en fomix escarchado, 12 x 12 cm', 4.00, 10, false,
   'admin', null, null),
  ((select id from public.categorias where slug = 'personajes'),
   'Llavero de osito', 'Llavero de fomix moldeado, colores a elección', 1.75, null, false,
   'admin', null, null),
  ((select id from public.categorias where slug = 'escolar'),
   'Portalápices decorado', 'Portalápices con nombre del estudiante', 3.00, 6, false,
   'admin', null, null)
on conflict (whatsapp_mensaje_id) do nothing;
