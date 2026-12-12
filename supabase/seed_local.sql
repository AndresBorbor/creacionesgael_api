-- Datos de ejemplo SOLO para desarrollo local (datos falsos).
-- Supabase local lo carga después de seed.sql (ver db.seed.sql_paths en config.jsonc)
-- en cada `supabase start` con base nueva y en cada `supabase db reset`.
-- No lo ejecutes en el proyecto de producción.
--
-- Incluye casos para probar la web y la API: destacados, agotados (stock 0), bajo pedido
-- (stock null), productos ocultos, una categoría oculta, productos sin categoría,
-- registros por WhatsApp y por administración, y productos con varias fotos.
--
-- Las fotos apuntan al Storage local (bucket productos, carpeta ejemplo/). Los archivos
-- los sube `npm run fotos:ejemplo` en creacionesgael_api (lo hace `npm run dev` en la raíz).
-- Si no se suben, la web muestra el dibujo de reemplazo.

-- ---------------------------------------------------------------
-- Categorías extra (las 5 básicas vienen de seed.sql)
-- ---------------------------------------------------------------
insert into public.categorias (nombre, slug, descripcion, orden, activo) values
  ('Navidad', 'navidad', 'Coronas, adornos y pesebres para la temporada', 6, true),
  ('Baby shower y bautizos', 'baby-shower-y-bautizos', 'Recuerdos y decoración para la llegada del bebé', 7, true),
  ('Recuerdos y souvenirs', 'recuerdos-y-souvenirs', 'Detalles para regalar a los invitados', 8, true),
  ('Letras y nombres', 'letras-y-nombres', 'Nombres decorados para puertas, mesas y fotos', 9, true),
  ('Halloween', 'halloween', 'Temporada terminada: categoría oculta para probar filtros', 10, false)
on conflict (slug) do nothing;

update public.categorias set descripcion = v.descripcion
from (values
  ('flores', 'Flores y ramos de fomix que no se marchitan'),
  ('cajas-y-empaques', 'Cajas y bolsitas decoradas para regalar'),
  ('decoracion-de-fiestas', 'Centros de mesa, banderines y toppers'),
  ('personajes', 'Muñecos, llaveros y figuras'),
  ('escolar', 'Útiles y decoración para la escuela')
) as v(slug, descripcion)
where categorias.slug = v.slug and categorias.descripcion is null;

-- ---------------------------------------------------------------
-- Productos (ids fijos para poder enlazar las fotos)
-- ---------------------------------------------------------------
insert into public.productos
  (id, categoria_id, nombre, descripcion, precio, stock, activo, destacado, origen, registrado_por, whatsapp_mensaje_id, creado_en)
select
  p.id::uuid, c.id, p.nombre, p.descripcion, p.precio, p.stock, p.activo, p.destacado, p.origen,
  case when p.origen = 'whatsapp' then '593991234567' end,
  case when p.origen = 'whatsapp' then 'wamid.ejemplo.' || right(p.id, 2) end,
  now() - (p.dias || ' days')::interval
from (values
  -- id                                     categoría                  nombre                                descripción                                                                  precio  stock activo destacado origen      días
  ('10000000-0000-4000-8000-000000000001', 'flores',                  'Flor de fomix rosada',               'Flor decorativa de 20 cm con hojas verdes, ideal para centros de mesa',     3.50,   null, true,  true,  'whatsapp', 2),
  ('10000000-0000-4000-8000-000000000002', 'flores',                  'Girasol grande',                     'Girasol de 35 cm con tallo de alambre forrado',                              5.25,   4,    true,  false, 'whatsapp', 9),
  ('10000000-0000-4000-8000-000000000003', 'flores',                  'Ramo de 6 rosas',                    'Ramo de rosas rojas de fomix con papel coreano y lazo de satín',             12.00,  null, true,  true,  'whatsapp', 1),
  ('10000000-0000-4000-8000-000000000004', 'flores',                  'Tulipanes en maceta',                'Tres tulipanes amarillos en maceta de cartón decorada',                      7.50,   2,    true,  false, 'admin',    20),
  ('10000000-0000-4000-8000-000000000005', 'flores',                  'Orquídea blanca',                    'Orquídea de fomix moldeado a calor, 40 cm de alto',                          9.00,   0,    true,  false, 'admin',    35),
  ('10000000-0000-4000-8000-000000000006', 'cajas-y-empaques',        'Caja de regalo con moño',            'Caja de cartón forrada en fomix escarchado, 12 x 12 cm',                     4.00,   10,   true,  false, 'admin',    14),
  ('10000000-0000-4000-8000-000000000007', 'cajas-y-empaques',        'Caja corazón para chocolates',       'Caja en forma de corazón con tapa, para 9 chocolates',                       6.50,   null, true,  false, 'whatsapp', 6),
  ('10000000-0000-4000-8000-000000000008', 'cajas-y-empaques',        'Bolsitas sorpresa x10',              'Diez bolsitas de fiesta con el personaje que elijas',                        8.00,   5,    true,  false, 'admin',    22),
  ('10000000-0000-4000-8000-000000000009', 'decoracion-de-fiestas',   'Centro de mesa de cumpleaños',       'Centro de mesa con globos y nombre personalizado',                           8.00,   null, true,  true,  'admin',    4),
  ('10000000-0000-4000-8000-000000000010', 'decoracion-de-fiestas',   'Banderín "Feliz cumpleaños"',        'Banderín de 2 m con letras de colores',                                      10.00,  3,    true,  false, 'whatsapp', 11),
  ('10000000-0000-4000-8000-000000000011', 'decoracion-de-fiestas',   'Topper para torta con nombre',       'Topper de 15 cm con nombre y edad, en el color de tu fiesta',                3.50,   null, true,  false, 'whatsapp', 3),
  ('10000000-0000-4000-8000-000000000012', 'decoracion-de-fiestas',   'Piñata mini de estrella',            'Producto descontinuado: oculto en la web',                                   6.00,   null, false, false, 'admin',    60),
  ('10000000-0000-4000-8000-000000000013', 'personajes',              'Llavero de osito',                   'Llavero de fomix moldeado, colores a elección',                              1.75,   null, true,  false, 'admin',    18),
  ('10000000-0000-4000-8000-000000000014', 'personajes',              'Unicornio decorativo',               'Unicornio de 25 cm con crin de colores y escarcha',                          4.50,   6,    true,  true,  'whatsapp', 5),
  ('10000000-0000-4000-8000-000000000015', 'personajes',              'Dinosaurio para lápiz',              'Adorno de dinosaurio que se coloca en la punta del lápiz',                   2.00,   20,   true,  false, 'admin',    25),
  ('10000000-0000-4000-8000-000000000016', 'personajes',              'Muñeca de fomix 3D',                 'Muñeca de 30 cm con vestido y peinado personalizados',                       11.00,  1,    true,  false, 'whatsapp', 8),
  ('10000000-0000-4000-8000-000000000017', 'escolar',                 'Portalápices decorado',              'Portalápices con nombre del estudiante',                                     3.00,   6,    true,  false, 'admin',    30),
  ('10000000-0000-4000-8000-000000000018', 'escolar',                 'Marcapáginas de animales x3',        'Tres marcapáginas: gato, perro y búho',                                      2.50,   15,   true,  false, 'admin',    28),
  ('10000000-0000-4000-8000-000000000019', 'escolar',                 'Carátula para cuaderno',             'Carátula decorada con el nombre y la materia',                               1.50,   null, true,  false, 'whatsapp', 12),
  ('10000000-0000-4000-8000-000000000020', 'escolar',                 'Letrero "Mi aula"',                  'Letrero de bienvenida de 60 cm para el aula',                                9.50,   null, true,  false, 'admin',    40),
  ('10000000-0000-4000-8000-000000000021', 'navidad',                 'Corona navideña',                    'Corona de 35 cm con hojas, piñas y lazo rojo',                               15.00,  2,    true,  true,  'whatsapp', 1),
  ('10000000-0000-4000-8000-000000000022', 'navidad',                 'Bota navideña con nombre',           'Bota de 30 cm para colgar, con el nombre en escarcha',                       5.00,   null, true,  false, 'whatsapp', 2),
  ('10000000-0000-4000-8000-000000000023', 'navidad',                 'Adornos para el árbol x6',           'Seis adornos: estrellas, campanas y muñecos de nieve',                       7.00,   8,    true,  false, 'admin',    7),
  ('10000000-0000-4000-8000-000000000024', 'navidad',                 'Pesebre de fomix',                   'Pesebre de 12 piezas con base de 40 x 25 cm',                                25.00,  null, true,  true,  'admin',    3),
  ('10000000-0000-4000-8000-000000000025', 'baby-shower-y-bautizos',  'Recuerdos de bautizo x12',           'Doce recuerdos con angelito y nombre del bebé',                              18.00,  null, true,  false, 'whatsapp', 10),
  ('10000000-0000-4000-8000-000000000026', 'baby-shower-y-bautizos',  'Centro de mesa baby shower',         'Centro de mesa con cigüeña y globos en tonos pastel',                        9.00,   4,    true,  false, 'admin',    16),
  ('10000000-0000-4000-8000-000000000027', 'baby-shower-y-bautizos',  'Biberón decorativo',                 'Biberón de fomix de 12 cm para recuerdos',                                   2.25,   0,    true,  false, 'admin',    45),
  ('10000000-0000-4000-8000-000000000028', 'recuerdos-y-souvenirs',   'Imanes de nevera x6',                'Seis imanes de frutas y flores',                                             6.00,   10,   true,  false, 'admin',    21),
  ('10000000-0000-4000-8000-000000000029', 'recuerdos-y-souvenirs',   'Souvenir de graduación',             'Birrete con diploma y nombre del graduado',                                  2.75,   null, true,  false, 'whatsapp', 13),
  ('10000000-0000-4000-8000-000000000030', 'letras-y-nombres',        'Letras 3D para nombre (por letra)',  'Letra de 20 cm forrada en fomix, precio por letra',                          2.00,   null, true,  true,  'admin',    6),
  ('10000000-0000-4000-8000-000000000031', 'letras-y-nombres',        'Nombre decorado para puerta',        'Nombre con flores y mariposas, hasta 8 letras',                              8.50,   null, true,  false, 'whatsapp', 4),
  ('10000000-0000-4000-8000-000000000032', 'halloween',               'Calabaza de Halloween',              'Calabaza sonriente de 15 cm (su categoría está oculta)',                     3.00,   12,   true,  false, 'admin',    50),
  ('10000000-0000-4000-8000-000000000033', null,                      'Mariposas sueltas x10',              'Diez mariposas de colores para decorar (aún sin categoría)',                 3.25,   null, true,  false, 'whatsapp', 0)
) as p(id, categoria, nombre, descripcion, precio, stock, activo, destacado, origen, dias)
left join public.categorias c on c.slug = p.categoria
on conflict (id) do nothing;

-- ---------------------------------------------------------------
-- Fotos (algunos productos con varias; otros sin foto a propósito)
-- ---------------------------------------------------------------
insert into public.producto_imagenes (producto_id, url, ruta_storage, orden, es_principal)
select
  p.id::uuid,
  'http://127.0.0.1:54321/storage/v1/object/public/productos/ejemplo/' || right(p.id, 2) || '-' || f.orden || '.svg',
  'ejemplo/' || right(p.id, 2) || '-' || f.orden || '.svg',
  f.orden,
  f.orden = 0
from (values
  ('10000000-0000-4000-8000-000000000001', 1), ('10000000-0000-4000-8000-000000000002', 1),
  ('10000000-0000-4000-8000-000000000003', 3), ('10000000-0000-4000-8000-000000000004', 1),
  ('10000000-0000-4000-8000-000000000005', 1), ('10000000-0000-4000-8000-000000000006', 1),
  ('10000000-0000-4000-8000-000000000007', 1), ('10000000-0000-4000-8000-000000000008', 2),
  ('10000000-0000-4000-8000-000000000009', 2), ('10000000-0000-4000-8000-000000000010', 1),
  ('10000000-0000-4000-8000-000000000011', 1), ('10000000-0000-4000-8000-000000000012', 1),
  ('10000000-0000-4000-8000-000000000014', 2), ('10000000-0000-4000-8000-000000000015', 1),
  ('10000000-0000-4000-8000-000000000016', 1), ('10000000-0000-4000-8000-000000000017', 1),
  ('10000000-0000-4000-8000-000000000018', 1), ('10000000-0000-4000-8000-000000000020', 1),
  ('10000000-0000-4000-8000-000000000021', 2), ('10000000-0000-4000-8000-000000000022', 1),
  ('10000000-0000-4000-8000-000000000023', 1), ('10000000-0000-4000-8000-000000000024', 3),
  ('10000000-0000-4000-8000-000000000025', 1), ('10000000-0000-4000-8000-000000000026', 1),
  ('10000000-0000-4000-8000-000000000028', 1), ('10000000-0000-4000-8000-000000000029', 1),
  ('10000000-0000-4000-8000-000000000030', 2), ('10000000-0000-4000-8000-000000000031', 1),
  ('10000000-0000-4000-8000-000000000032', 1), ('10000000-0000-4000-8000-000000000033', 1)
  -- sin foto: 13 (llavero), 19 (carátula), 27 (biberón)
) as p(id, fotos)
cross join lateral generate_series(0, p.fotos - 1) as f(orden)
where not exists (
  select 1 from public.producto_imagenes i where i.producto_id = p.id::uuid
);
