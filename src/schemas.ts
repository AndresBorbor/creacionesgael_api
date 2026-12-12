import { z } from "zod";

// Validación de lo que llega en las peticiones.

const slug = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Usa minúsculas, números y guiones (ej. cajas-de-regalo)");

export const idParam = z.object({ id: z.uuid("El id no es válido") });

export const filtroPublico = z.object({
  pagina: z.coerce.number().int().min(1).max(1000).default(1),
  limite: z.coerce.number().int().min(1).max(50).default(24),
  categoria: slug.optional(),
  q: z.string().trim().max(80).optional(),
});

export const filtroAdmin = filtroPublico.extend({
  activo: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

const precio = z
  .number()
  .positive("El precio debe ser mayor que 0")
  .max(99999999.99)
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(String(v)), "El precio admite hasta 2 decimales");

export const cambiosProducto = z
  .strictObject({
    nombre: z.string().trim().min(1).max(120).optional(),
    descripcion: z.string().trim().min(1).max(1000).optional(),
    precio: precio.optional(),
    stock: z.number().int().min(0).nullable().optional(),
    categoria_id: z.uuid().nullable().optional(),
    activo: z.boolean().optional(),
    destacado: z.boolean().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, "Envía al menos un campo para cambiar");

export const nuevaCategoria = z.strictObject({
  nombre: z.string().trim().min(1).max(60),
  slug,
  descripcion: z.string().trim().max(300).nullable().optional(),
  orden: z.number().int().min(0).max(10000).optional(),
  activo: z.boolean().optional(),
});

export const cambiosCategoria = nuevaCategoria
  .partial()
  .refine((o) => Object.keys(o).length > 0, "Envía al menos un campo para cambiar");
