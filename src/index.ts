import { crearApp } from "./app.js";
import { loadConfig } from "./config.js";
import type { CatalogoRepository } from "./repositories/catalogo.js";
import { MemoriaCatalogoRepository, datosDeEjemplo } from "./repositories/memoria.js";
import { SupabaseCatalogoRepository } from "./repositories/supabase.js";

const config = loadConfig();

let repo: CatalogoRepository;
if (config.dataSource === "supabase" && config.supabase) {
  repo = new SupabaseCatalogoRepository(config.supabase);
} else {
  const { categorias, productos } = datosDeEjemplo();
  repo = new MemoriaCatalogoRepository(categorias, productos);
  console.warn("Usando datos de ejemplo en memoria (DATA_SOURCE=memoria)");
}

const app = crearApp({
  repo,
  adminToken: config.adminToken,
  corsOrigins: config.corsOrigins,
  trustProxy: config.trustProxy,
});

app.listen(config.port, () => {
  console.log(`API de Creaciones Gael escuchando en el puerto ${config.port}`);
});
