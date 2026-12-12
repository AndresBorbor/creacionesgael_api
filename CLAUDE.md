# creacionesgael_api

API de Creaciones Gael (bazar de manualidades en fomix): Express 5 + TypeScript + Zod,
datos en Supabase. Puerto 3001. Es la **dueña del esquema** de la base de datos.

## Reglas del proyecto

- Todo en español: código, comentarios, commits y respuestas.
- **Nunca subas secretos.** Los `.env` están en `.gitignore`; solo se versiona `.env.example`.
  Revisa `git status` antes de cada commit.
- Commits directos a `main` autorizados por Des, con mensajes en español.
- Antes de cerrar un cambio: `npm test` y `npm run typecheck`.
- Nada contra el Supabase remoto (`supabase db push`, `link`) sin que Des lo pida.
- Este repo es parte de un espacio de trabajo con api, web y bot:
  [AndresBorbor/creacionesgael](https://github.com/AndresBorbor/creacionesgael) explica cómo
  clonar los tres juntos y levantarlos con `npm run dev`.

## Propias de la API

- El esquema vive **solo** en `supabase/migrations/`. Cambios = migración nueva
  (`npx supabase migration new <nombre>`); nunca edites una ya aplicada.
- `supabase/seed.sql` vale para cualquier entorno; `supabase/seed_local.sql` y
  `supabase/local/` son **solo** para local.
- `producto_imagenes.url` exige `https://` en producción; en local se acepta http hacia
  Supabase local (`supabase/local/fotos_http_local.sql`).
- El catálogo público solo muestra productos activos de categorías activas (o sin categoría);
  la administración (`Authorization: Bearer ADMIN_API_TOKEN`) ve todo.
- `DATA_SOURCE=memoria` funciona sin base de datos. Supabase CLI es devDependency:
  `npx supabase …`, `npm run db:start|db:reset`; pgTAP con `npx supabase test db`.
