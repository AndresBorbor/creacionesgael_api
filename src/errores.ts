import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { ConflictoError, ReferenciaInvalidaError } from "./repositories/catalogo.js";

export class NoEncontradoError extends Error {}

export const noEncontrado: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { mensaje: "Ruta no encontrada" } });
};

export const manejarErrores: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        mensaje: "Datos no válidos",
        detalles: err.issues.map((i) => ({ campo: i.path.join("."), mensaje: i.message })),
      },
    });
    return;
  }
  if (err instanceof NoEncontradoError) {
    res.status(404).json({ error: { mensaje: err.message } });
    return;
  }
  if (err instanceof ConflictoError) {
    res.status(409).json({ error: { mensaje: err.message } });
    return;
  }
  if (err instanceof ReferenciaInvalidaError) {
    res.status(400).json({ error: { mensaje: err.message } });
    return;
  }
  // JSON mal formado o cuerpo demasiado grande (body-parser)
  const status = (err as { status?: number }).status;
  if (status === 400 || status === 413) {
    res.status(status).json({ error: { mensaje: "El cuerpo de la petición no es válido" } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { mensaje: "Error interno" } });
};
