import { Router } from "express";
import type { CatalogoRepository } from "../repositories/catalogo.js";
import { NoEncontradoError } from "../errores.js";
import { filtroPublico, idParam } from "../schemas.js";

export function rutasPublicas(repo: CatalogoRepository): Router {
  const router = Router();

  router.get("/productos", async (req, res) => {
    const filtro = filtroPublico.parse(req.query);
    res.json(await repo.listarProductos(filtro));
  });

  router.get("/productos/:id", async (req, res) => {
    const { id } = idParam.parse(req.params);
    const producto = await repo.obtenerProducto(id);
    if (!producto) throw new NoEncontradoError("Producto no encontrado");
    res.json(producto);
  });

  router.get("/categorias", async (_req, res) => {
    res.json(await repo.listarCategorias());
  });

  return router;
}
