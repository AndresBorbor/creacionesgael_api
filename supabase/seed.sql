-- Categorías de ejemplo. Cámbialas a tu gusto.
insert into public.categorias (nombre, slug, orden) values
  ('Flores', 'flores', 1),
  ('Cajas y empaques', 'cajas-y-empaques', 2),
  ('Decoración de fiestas', 'decoracion-de-fiestas', 3),
  ('Personajes', 'personajes', 4),
  ('Escolar', 'escolar', 5)
on conflict (slug) do nothing;
