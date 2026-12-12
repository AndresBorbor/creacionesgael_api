-- Modelo de datos transaccional de Creaciones Gael
-- Ejecutar en Supabase > SQL Editor (o con `supabase db push`).
--
-- Tablas:
--   categorias          tipos de producto (Flores, Cajas, Fiestas...)
--   productos           lo que se vende; el bot de WhatsApp los registra
--   producto_imagenes   fotos de cada producto (en Supabase Storage)
--
-- El bot registra productos con la función registrar_producto_whatsapp,
-- que guarda el producto y su foto en una sola transacción.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------
-- Actualiza la columna actualizado_en en cada UPDATE
-- ---------------------------------------------------------------
create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------
-- Categorías
-- ---------------------------------------------------------------
create table if not exists public.categorias (
  id             uuid primary key default gen_random_uuid(),
  nombre         text not null check (char_length(nombre) between 1 and 60),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  descripcion    text check (char_length(descripcion) <= 300),
  orden          integer not null default 0,
  activo         boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

drop trigger if exists categorias_actualizado_en on public.categorias;
create trigger categorias_actualizado_en
  before update on public.categorias
  for each row execute function public.tocar_actualizado_en();

-- ---------------------------------------------------------------
-- Productos
-- ---------------------------------------------------------------
create table if not exists public.productos (
  id                   uuid primary key default gen_random_uuid(),
  categoria_id         uuid references public.categorias (id) on delete set null,
  nombre               text not null check (char_length(nombre) between 1 and 120),
  descripcion          text not null check (char_length(descripcion) between 1 and 1000),
  precio               numeric(10, 2) not null check (precio > 0),
  -- null = no se controla el stock (se hace bajo pedido)
  stock                integer check (stock is null or stock >= 0),
  activo               boolean not null default true,
  destacado            boolean not null default false,
  -- De dónde vino el registro
  origen               text not null default 'whatsapp' check (origen in ('whatsapp', 'admin')),
  -- Número de WhatsApp que lo registró (solo dígitos, sin +)
  registrado_por       text check (registrado_por ~ '^[0-9]{6,15}$'),
  -- ID del mensaje de WhatsApp: evita duplicados si Meta reenvía el webhook
  whatsapp_mensaje_id  text unique,
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now()
);

create index if not exists productos_categoria_idx on public.productos (categoria_id);
create index if not exists productos_activo_creado_idx on public.productos (activo, creado_en desc);

drop trigger if exists productos_actualizado_en on public.productos;
create trigger productos_actualizado_en
  before update on public.productos
  for each row execute function public.tocar_actualizado_en();

-- ---------------------------------------------------------------
-- Imágenes de producto
-- ---------------------------------------------------------------
create table if not exists public.producto_imagenes (
  id             uuid primary key default gen_random_uuid(),
  producto_id    uuid not null references public.productos (id) on delete cascade,
  -- URL pública de Supabase Storage
  url            text not null check (url ~ '^https://'),
  -- Ruta dentro del bucket (para poder borrar el archivo)
  ruta_storage   text not null,
  orden          integer not null default 0,
  es_principal   boolean not null default false,
  creado_en      timestamptz not null default now()
);

create index if not exists producto_imagenes_producto_idx
  on public.producto_imagenes (producto_id, orden);

-- Solo una imagen principal por producto
create unique index if not exists producto_imagenes_una_principal
  on public.producto_imagenes (producto_id) where es_principal;

-- ---------------------------------------------------------------
-- Registro desde el bot (una sola transacción, idempotente)
-- ---------------------------------------------------------------
create or replace function public.registrar_producto_whatsapp(
  p_nombre        text,
  p_precio        numeric,
  p_descripcion   text,
  p_imagen_url    text,
  p_ruta_storage  text,
  p_telefono      text,
  p_mensaje_id    text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  -- Si el mensaje ya se procesó, devuelve el producto existente
  select id into v_id from public.productos where whatsapp_mensaje_id = p_mensaje_id;
  if v_id is not null then
    return v_id;
  end if;

  insert into public.productos (nombre, precio, descripcion, origen, registrado_por, whatsapp_mensaje_id)
  values (p_nombre, p_precio, p_descripcion, 'whatsapp', p_telefono, p_mensaje_id)
  returning id into v_id;

  insert into public.producto_imagenes (producto_id, url, ruta_storage, orden, es_principal)
  values (v_id, p_imagen_url, p_ruta_storage, 0, true);

  return v_id;
end;
$$;

-- Solo el servidor (service role) puede llamarla
revoke all on function public.registrar_producto_whatsapp(text, numeric, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.registrar_producto_whatsapp(text, numeric, text, text, text, text, text) to service_role;

-- ---------------------------------------------------------------
-- Seguridad (RLS): el público solo LEE lo activo.
-- La API y el bot escriben con la service role key, que vive solo en el servidor.
-- ---------------------------------------------------------------
alter table public.categorias enable row level security;
alter table public.productos enable row level security;
alter table public.producto_imagenes enable row level security;

drop policy if exists "Lectura pública de categorías activas" on public.categorias;
create policy "Lectura pública de categorías activas"
  on public.categorias for select to anon, authenticated
  using (activo);

drop policy if exists "Lectura pública de productos activos" on public.productos;
create policy "Lectura pública de productos activos"
  on public.productos for select to anon, authenticated
  using (activo);

drop policy if exists "Lectura pública de imágenes de productos activos" on public.producto_imagenes;
create policy "Lectura pública de imágenes de productos activos"
  on public.producto_imagenes for select to anon, authenticated
  using (exists (
    select 1 from public.productos p where p.id = producto_id and p.activo
  ));

-- ---------------------------------------------------------------
-- Bucket de fotos (público para que la web las muestre)
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('productos', 'productos', true)
on conflict (id) do nothing;
