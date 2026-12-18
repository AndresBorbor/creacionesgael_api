# Creaciones Gael: API y base de datos

API del catálogo de **Creaciones Gael**, tienda bazar de manualidades en fomix.
La dueña registra productos por WhatsApp (bot en otro repositorio); esta API los
entrega a la web (`creacionesgael_web`) y permite editarlos.

## Tecnología

- Node.js 20+ con TypeScript y Express 5
- Supabase: Postgres para los datos y Storage para las fotos
- Zod para validar lo que llega, Helmet, CORS y límite de peticiones
- Vitest + Supertest para las pruebas

## Modelo de datos (transaccional)

Archivo: `supabase/migrations/20261212000000_modelo_inicial.sql`

```
categorias 1 ──── * productos 1 ──── * producto_imagenes
```

| Tabla | Para qué | Columnas principales |
| --- | --- | --- |
| `categorias` | Tipos de producto (Flores, Fiestas…) | `nombre`, `slug` (único), `orden`, `activo` |
| `productos` | Lo que se vende | `nombre`, `descripcion`, `precio` (2 decimales, > 0), `stock` (vacío = bajo pedido), `categoria_id`, `activo`, `destacado`, `origen` (`whatsapp` o `admin`), `registrado_por` (número que lo envió), `whatsapp_mensaje_id` (único) |
| `producto_imagenes` | Fotos de cada producto | `producto_id`, `url`, `ruta_storage`, `orden`, `es_principal` (una por producto) |

Todas las tablas tienen `creado_en`; `categorias` y `productos` también `actualizado_en`,
que se actualiza sola con un trigger.

Seguridad (RLS): el público solo puede **leer** categorías y productos activos, y las
fotos de productos activos. Las escrituras se hacen con la clave de servicio, que vive
solo en el servidor.

### Cómo guarda el bot un producto

El bot sube la foto a Storage (bucket `productos`) y luego llama a una función que
guarda el producto y su foto en **una sola transacción**:

```ts
const { data: productoId, error } = await supabase.rpc("registrar_producto_whatsapp", {
  p_nombre: "Flor de fomix",
  p_precio: 3.5,
  p_descripcion: "Flor decorativa de 20 cm",
  p_imagen_url: urlPublica,
  p_ruta_storage: ruta,          // ej. "3f2a....jpg"
  p_telefono: mensaje.from,       // solo dígitos
  p_mensaje_id: mensaje.id,       // id del mensaje de WhatsApp
});
```

Si Meta reenvía el mismo mensaje, la función devuelve el producto ya creado en vez de
duplicarlo. Solo la clave de servicio puede llamarla.

## Endpoints

Respuesta paginada: `{ "datos": [...], "total": 3, "pagina": 1, "limite": 24 }`.
Errores: `{ "error": { "mensaje": "...", "detalles": [...] } }`.

### Formas de respuesta

Producto (público):

```json
{
  "id": "uuid",
  "nombre": "Flor de fomix",
  "descripcion": "Flor decorativa de 20 cm",
  "precio": 3.5,
  "stock": null,
  "destacado": true,
  "categoria": { "id": "uuid", "nombre": "Flores", "slug": "flores" },
  "imagenes": [{ "id": "uuid", "url": "https://...", "orden": 0, "es_principal": true }],
  "imagen_principal": "https://...",
  "creado_en": "2026-12-12T15:00:00.000Z"
}
```

- `precio` es número con hasta 2 decimales, en dólares.
- `stock` en `null` significa que se hace bajo pedido.
- `categoria` e `imagen_principal` pueden ser `null`.
- El producto de administración agrega `activo`, `origen` (`whatsapp` o `admin`),
  `registrado_por` y `actualizado_en`.

Categoría: `{ "id", "nombre", "slug", "descripcion", "orden", "activo" }`.

Códigos de error: `400` datos no válidos, `401` falta o falla el token, `404` no existe,
`409` slug repetido, `429` demasiadas peticiones, `500` error interno.

### Públicos

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/salud` | Comprueba que la API está viva |
| GET | `/api/productos` | Productos activos. Filtros: `categoria` (slug), `q` (texto), `pagina`, `limite` (máx. 50) |
| GET | `/api/productos/:id` | Un producto activo |
| GET | `/api/categorias` | Categorías activas |

Los productos de una categoría oculta (`activo = false`) no se publican aunque estén activos;
reaparecen al reactivar la categoría. Los productos sin categoría sí se publican. La
administración los ve todos.

### Administración

Requieren la cabecera `Authorization: Bearer <ADMIN_API_TOKEN>`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/admin/productos` | Todos los productos; filtro extra `activo=true/false` |
| GET | `/api/admin/productos/:id` | Un producto con sus datos internos |
| PATCH | `/api/admin/productos/:id` | Cambia `nombre`, `descripcion`, `precio`, `stock`, `categoria_id`, `activo` (ocultar) o `destacado` |
| GET | `/api/admin/categorias` | Todas las categorías |
| POST | `/api/admin/categorias` | Crea una categoría (`nombre`, `slug`, `descripcion`, `orden`, `activo`) |
| PATCH | `/api/admin/categorias/:id` | Edita una categoría |

Ejemplo, ocultar un producto:

```bash
curl -X PATCH http://localhost:3001/api/admin/productos/ID \
  -H "Authorization: Bearer $ADMIN_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"activo": false}'
```

## Puesta en marcha local

1. `npm install`
2. Copia `.env.example` a `.env`. Con `DATA_SOURCE=memoria` la API arranca con
   productos de ejemplo, sin base de datos (útil para probar la web).
3. Pon un `ADMIN_API_TOKEN` de al menos 32 caracteres:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
4. `npm run dev` y abre `http://localhost:3001/api/productos`

Pruebas: `npm test` · Tipos: `npm run typecheck` · Compilar: `npm run build`

## Supabase local (Docker)

Con Docker Desktop abierto, Supabase corre en tu computadora con el mismo esquema:

1. `npm run db:start` (la primera vez descarga las imágenes). Aplica la migración,
   `supabase/local/fotos_http_local.sql`, `seed.sql` y `seed_local.sql`.
2. `npx supabase status` muestra la URL (`http://127.0.0.1:54321`) y las claves locales;
   cópialas a `.env` con `DATA_SOURCE=supabase`.
3. `npm run fotos:ejemplo` sube las fotos de los productos de ejemplo al Storage local.
4. `npm run dev`. Studio queda en `http://127.0.0.1:54323`.

- `npm run db:reset` borra los datos locales y los vuelve a cargar desde cero.
- `npm run db:stop` apaga los contenedores (los datos se conservan).
- `npx supabase test db` corre las pruebas SQL de `supabase/tests/`.
- Solo en local: `seed_local.sql` (33 productos falsos) y `local/fotos_http_local.sql`, que
  acepta fotos `http://` del Storage local. En producción las fotos deben ser `https://`.
- Analytics está desactivado en `config.jsonc`: su contenedor (Vector) no funciona con
  Docker Desktop en Windows.

## Conectar con Supabase

1. Crea un proyecto en Supabase (plan gratuito).
2. En **SQL Editor** ejecuta `supabase/migrations/20261212000000_modelo_inicial.sql`
   y, si quieres categorías de ejemplo, `supabase/seed.sql`.
3. En **Project Settings > API** copia la URL, la clave `anon` y la `service_role` a `.env`.
4. Cambia `DATA_SOURCE=supabase`.

La clave `service_role` salta las reglas de seguridad: úsala solo en el servidor,
nunca en la web ni en el repositorio.

## Publicar (Railway u otro)

- Comando de build: `npm run build` · Comando de inicio: `npm start`
- Variables: las de `.env.example`, con `TRUST_PROXY=1` y en `CORS_ORIGINS` la URL de la web.

## Variables de entorno

| Variable | Para qué sirve |
| --- | --- |
| `PORT` | Puerto (por defecto 3001) |
| `DATA_SOURCE` | `supabase` o `memoria` |
| `SUPABASE_URL` | URL del proyecto |
| `SUPABASE_ANON_KEY` | Clave pública, para las lecturas del catálogo (con RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave de servicio, solo para administración |
| `ADMIN_API_TOKEN` | Token de los endpoints `/api/admin` (mín. 32 caracteres) |
| `CORS_ORIGINS` | Orígenes permitidos, separados por coma |
| `TRUST_PROXY` | `1` si corre detrás de un proxy |

## Docker

`Dockerfile` con dos etapas: `dev` (tsx watch) y `prod` (JS compilado, sin devDependencies,
usuario `node`, healthcheck en `/salud`). Las variables no van en la imagen:

```bash
docker build --target prod -t creacionesgael/api .
docker run --env-file .env -p 3001:3001 creacionesgael/api
```

Para levantar todo junto (api, web, bot y Supabase local) usa `npm run docker:up` desde el
[espacio de trabajo](https://github.com/AndresBorbor/creacionesgael).
