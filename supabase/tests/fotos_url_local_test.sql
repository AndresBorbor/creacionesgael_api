-- Pruebas de la regla de URL de fotos en la base LOCAL.
-- Ejecutar con Supabase local corriendo: npx supabase test db
begin;
select plan(5);

insert into public.productos (id, nombre, descripcion, precio, origen)
values ('00000000-0000-0000-0000-0000000000f1', 'Prueba foto', 'Producto de prueba', 1, 'admin');

select lives_ok(
  $$insert into public.producto_imagenes (producto_id, url, ruta_storage, orden)
    values ('00000000-0000-0000-0000-0000000000f1',
            'http://127.0.0.1:54321/storage/v1/object/public/productos/whatsapp/abc.jpg',
            'whatsapp/abc.jpg', 0)$$,
  'acepta la URL http del Storage local (127.0.0.1)'
);

select lives_ok(
  $$insert into public.producto_imagenes (producto_id, url, ruta_storage, orden)
    values ('00000000-0000-0000-0000-0000000000f1',
            'http://localhost:54321/storage/v1/object/public/productos/whatsapp/def.png',
            'whatsapp/def.png', 1)$$,
  'acepta la URL http del Storage local (localhost)'
);

select lives_ok(
  $$insert into public.producto_imagenes (producto_id, url, ruta_storage, orden)
    values ('00000000-0000-0000-0000-0000000000f1',
            'https://ejemplo.supabase.co/storage/v1/object/public/productos/x.jpg',
            'x.jpg', 2)$$,
  'sigue aceptando https'
);

select throws_ok(
  $$insert into public.producto_imagenes (producto_id, url, ruta_storage, orden)
    values ('00000000-0000-0000-0000-0000000000f1', 'http://ejemplo.com/foto.jpg', 'foto.jpg', 3)$$,
  '23514', null,
  'rechaza http de cualquier otro dominio'
);

select throws_ok(
  $$insert into public.producto_imagenes (producto_id, url, ruta_storage, orden)
    values ('00000000-0000-0000-0000-0000000000f1', 'http://127.0.0.1:54321/otra/ruta.jpg', 'ruta.jpg', 4)$$,
  '23514', null,
  'rechaza http local fuera de /storage/v1/object/public/'
);

select * from finish();
rollback;
