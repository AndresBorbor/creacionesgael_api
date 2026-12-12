import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { requiereAdmin } from "./auth.js";
import { manejarErrores, noEncontrado } from "./errores.js";
import type { CatalogoRepository } from "./repositories/catalogo.js";
import { rutasAdmin } from "./routes/admin.js";
import { rutasPublicas } from "./routes/publico.js";

export interface OpcionesApp {
  repo: CatalogoRepository;
  adminToken: string;
  corsOrigins: string[];
  trustProxy?: number;
}

export function crearApp({ repo, adminToken, corsOrigins, trustProxy = 0 }: OpcionesApp) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", trustProxy);

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigins,
      methods: ["GET", "POST", "PATCH"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  app.use(express.json({ limit: "20kb" }));

  app.get("/salud", (_req, res) => {
    res.json({ estado: "ok" });
  });

  const limitePublico = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: "draft-8", legacyHeaders: false });
  const limiteAdmin = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false });

  app.use("/api/admin", limiteAdmin, requiereAdmin(adminToken), rutasAdmin(repo));
  app.use("/api", limitePublico, rutasPublicas(repo));

  app.use(noEncontrado);
  app.use(manejarErrores);
  return app;
}
