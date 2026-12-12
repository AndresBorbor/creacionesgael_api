import { Router } from "express";
import type { CatalogoRepository } from "../repositories/catalogo.js";
import { NoEncontradoError } from "../errores.js";
import {
  cambiosCategoria,
  cambiosProducto,
  filtroAdmin,
  idParam,
  nuevaCategoria,
} from "../schemas.js";

export function rutasAdmin(repo: CatalogoRepository): Router {
  const router = Router();

  router.get("/productos", async (req, res) => {
    res.json(await repo.listarProductosAdmin(filtroAdmin.parse(req.query)));
  });

  router.get("/productos/:id", async (req, res) => {
    const { id } = idParam.parse(req.params);
    const producto = await repo.obtenerProductoAdmin(id);
    if (!producto) throw new NoEncontradoError("Producto no encontrado");
    res.json(producto);
  });

  // Editar precio, descripción, categoría, ocultar (activo: false), destacar, etc.
  router.patch("/productos/:id", async (req, res) => {
    const { id } = idParam.parse(req.params);
    const cambios = cambiosProducto.parse(req.body);
    const producto = await repo.actualizarProducto(id, cambios);
    if (!producto) throw new NoEncontradoError("Producto no encontrado");
    res.json(producto);
  });

  router.get("/categorias", async (_req, res) => {
    res.json(await repo.listarCategoriasAdmin());
  });

  router.post("/categorias", async (req, res) => {
    const categoria = await repo.crearCategoria(nuevaCategoria.parse(req.body));
    res.status(201).json(categoria);
  });

  router.patch("/categorias/:id", async (req, res) => {
    const { id } = idParam.parse(req.params);
    const categoria = await repo.actualizarCategoria(id, cambiosCategoria.parse(req.body));
    if (!categoria) throw new NoEncontradoError("Categoría no encontrada");
    res.json(categoria);
  });

  return router;
}
