import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { crearApp } from "../src/app.js";
import { MemoriaCatalogoRepository, datosDeEjemplo } from "../src/repositories/memoria.js";

const TOKEN = "t".repeat(40);
const FLOR = "5b2e7d10-2222-4f7a-8b62-000000000001";
const CENTRO = "5b2e7d10-2222-4f7a-8b62-000000000002";

let app: ReturnType<typeof crearApp>;

beforeEach(() => {
  const { categorias, productos } = datosDeEjemplo();
  app = crearApp({
    repo: new MemoriaCatalogoRepository(categorias, productos),
    adminToken: TOKEN,
    corsOrigins: ["http://localhost:5173"],
  });
});

const admin = (r: request.Test) => r.set("Authorization", `Bearer ${TOKEN}`);

describe("catálogo público", () => {
  it("responde la salud", async () => {
    const res = await request(app).get("/salud");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ estado: "ok" });
  });

  it("lista productos activos con los destacados primero", async () => {
    const res = await request(app).get("/api/productos");
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.datos[0].nombre).toBe("Flor de fomix");
    expect(res.body.datos[0]).not.toHaveProperty("registrado_por");
    expect(res.body.datos[0]).not.toHaveProperty("activo");
  });

  it("filtra por categoría y por búsqueda sin importar tildes", async () => {
    const porCategoria = await request(app).get("/api/productos?categoria=flores");
    expect(porCategoria.body.datos.map((p: { nombre: string }) => p.nombre)).toEqual([
      "Flor de fomix",
      "Girasol grande",
    ]);

    const porTexto = await request(app).get("/api/productos?q=cumpleanos");
    expect(porTexto.body.total).toBe(1);
    expect(porTexto.body.datos[0].id).toBe(CENTRO);
  });

  it("pagina los resultados", async () => {
    const res = await request(app).get("/api/productos?limite=2&pagina=2");
    expect(res.body.datos).toHaveLength(1);
    expect(res.body).toMatchObject({ total: 3, pagina: 2, limite: 2 });
  });

  it("rechaza parámetros no válidos", async () => {
    expect((await request(app).get("/api/productos?limite=500")).status).toBe(400);
    expect((await request(app).get("/api/productos?categoria=Mal%20Slug")).status).toBe(400);
    expect((await request(app).get("/api/productos/no-es-uuid")).status).toBe(400);
  });

  it("devuelve un producto y 404 si no existe", async () => {
    expect((await request(app).get(`/api/productos/${FLOR}`)).body.precio).toBe(3.5);
    const res = await request(app).get("/api/productos/00000000-0000-4000-8000-000000000000");
    expect(res.status).toBe(404);
  });

  it("lista categorías activas", async () => {
    const res = await request(app).get("/api/categorias");
    expect(res.body.map((c: { slug: string }) => c.slug)).toEqual(["flores", "decoracion-de-fiestas"]);
  });

  it("no publica productos ocultos", async () => {
    await admin(request(app).patch(`/api/admin/productos/${FLOR}`)).send({ activo: false });
    expect((await request(app).get(`/api/productos/${FLOR}`)).status).toBe(404);
    expect((await request(app).get("/api/productos")).body.total).toBe(2);
  });

  it("no publica productos de una categoría oculta, y los vuelve a mostrar al reactivarla", async () => {
    const fiestas = "8a1f0c55-1111-4c3e-9a51-000000000002";
    await admin(request(app).patch(`/api/admin/categorias/${fiestas}`)).send({ activo: false });

    const lista = await request(app).get("/api/productos");
    expect(lista.body.total).toBe(2);
    expect(lista.body.datos.map((p: { id: string }) => p.id)).not.toContain(CENTRO);
    expect((await request(app).get(`/api/productos/${CENTRO}`)).status).toBe(404);
    expect((await request(app).get("/api/productos?q=centro")).body.total).toBe(0);
    // La administración sí lo sigue viendo
    expect((await admin(request(app).get(`/api/admin/productos/${CENTRO}`))).status).toBe(200);

    await admin(request(app).patch(`/api/admin/categorias/${fiestas}`)).send({ activo: true });
    expect((await request(app).get(`/api/productos/${CENTRO}`)).status).toBe(200);
  });

  it("los productos sin categoría sí se publican", async () => {
    await admin(request(app).patch(`/api/admin/productos/${CENTRO}`)).send({ categoria_id: null });
    expect((await request(app).get(`/api/productos/${CENTRO}`)).body.categoria).toBeNull();
  });

  it("responde 404 en rutas desconocidas", async () => {
    expect((await request(app).get("/api/nada")).status).toBe(404);
  });

  it("solo permite CORS al origen configurado", async () => {
    const ok = await request(app).get("/api/productos").set("Origin", "http://localhost:5173");
    expect(ok.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    const otro = await request(app).get("/api/productos").set("Origin", "https://otro.example");
    expect(otro.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("administración", () => {
  it("pide token", async () => {
    expect((await request(app).get("/api/admin/productos")).status).toBe(401);
    const malo = await request(app).get("/api/admin/productos").set("Authorization", "Bearer x");
    expect(malo.status).toBe(401);
  });

  it("lista todos los productos con datos internos", async () => {
    await admin(request(app).patch(`/api/admin/productos/${FLOR}`)).send({ activo: false });
    const todos = await admin(request(app).get("/api/admin/productos"));
    expect(todos.body.total).toBe(3);
    expect(todos.body.datos[0]).toHaveProperty("origen", "whatsapp");
    const ocultos = await admin(request(app).get("/api/admin/productos?activo=false"));
    expect(ocultos.body.total).toBe(1);
  });

  it("edita un producto", async () => {
    const res = await admin(request(app).patch(`/api/admin/productos/${FLOR}`)).send({
      precio: 4.25,
      destacado: false,
      categoria_id: null,
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ precio: 4.25, destacado: false, categoria: null });
  });

  it("valida los cambios del producto", async () => {
    const url = `/api/admin/productos/${FLOR}`;
    expect((await admin(request(app).patch(url)).send({})).status).toBe(400);
    expect((await admin(request(app).patch(url)).send({ precio: -1 })).status).toBe(400);
    expect((await admin(request(app).patch(url)).send({ precio: 3.555 })).status).toBe(400);
    expect((await admin(request(app).patch(url)).send({ origen: "admin" })).status).toBe(400);
    const sinCategoria = await admin(request(app).patch(url)).send({
      categoria_id: "00000000-0000-4000-8000-000000000000",
    });
    expect(sinCategoria.status).toBe(400);
  });

  it("crea y edita categorías, sin slugs repetidos", async () => {
    const nueva = await admin(request(app).post("/api/admin/categorias")).send({
      nombre: "Cajas de regalo",
      slug: "cajas-de-regalo",
      orden: 3,
    });
    expect(nueva.status).toBe(201);

    const repetida = await admin(request(app).post("/api/admin/categorias")).send({
      nombre: "Otra",
      slug: "cajas-de-regalo",
    });
    expect(repetida.status).toBe(409);

    const editada = await admin(request(app).patch(`/api/admin/categorias/${nueva.body.id}`)).send({
      activo: false,
    });
    expect(editada.body.activo).toBe(false);
    expect((await request(app).get("/api/categorias")).body).toHaveLength(2);
  });

  it("rechaza JSON mal formado", async () => {
    const res = await admin(request(app).patch(`/api/admin/productos/${FLOR}`))
      .set("Content-Type", "application/json")
      .send("{malo");
    expect(res.status).toBe(400);
  });
});
