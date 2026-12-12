import { createHash, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";

// Protege /api/admin con un token Bearer que solo conoce la dueña (o el panel).
export function requiereAdmin(token: string): RequestHandler {
  const esperado = createHash("sha256").update(token).digest();
  return (req, res, next) => {
    const cabecera = req.get("authorization") ?? "";
    const [tipo, valor] = cabecera.split(" ");
    if (tipo !== "Bearer" || !valor) {
      res.status(401).json({ error: { mensaje: "Falta el token de administración" } });
      return;
    }
    const recibido = createHash("sha256").update(valor).digest();
    if (!timingSafeEqual(esperado, recibido)) {
      res.status(401).json({ error: { mensaje: "Token no válido" } });
      return;
    }
    next();
  };
}
