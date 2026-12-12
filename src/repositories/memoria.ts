import { randomUUID } from "node:crypto";
import type {
  CambiosCategoria,
  CambiosProducto,
  Categoria,
  FiltroProductos,
  NuevaCategoria,
  Pagina,
  Producto,
  ProductoAdmin,
} from "../types.js";
import { ConflictoError, ReferenciaInvalidaError, type CatalogoRepository } from "./catalogo.js";

// Repositorio en memoria: sirve para las pruebas y para probar el frontend
// sin una base de datos (DATA_SOURCE=memoria). Los datos se pierden al reiniciar.

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export class MemoriaCatalogoRepository implements CatalogoRepository {
  constructor(
    private categorias: Categoria[] = [],
    private productos: ProductoAdmin[] = [],
  ) {}

  private conCategoria(p: ProductoAdmin): ProductoAdmin {
    if (!p.categoria) return p;
    const c = this.categorias.find((x) => x.id === p.categoria!.id);
    return { ...p, categoria: c ? { id: c.id, nombre: c.nombre, slug: c.slug } : null };
  }

  private filtrar(
    filtro: FiltroProductos,
    incluir: (p: ProductoAdmin) => boolean = () => true,
  ): Pagina<ProductoAdmin> {
    const q = filtro.q ? normalizar(filtro.q.trim()) : "";
    const lista = this.productos
      .filter(incluir)
      .map((p) => this.conCategoria(p))
      .filter((p) => filtro.activo === undefined || p.activo === filtro.activo)
      .filter((p) => !filtro.categoria || p.categoria?.slug === filtro.categoria)
      .filter(
        (p) => !q || normalizar(p.nombre).includes(q) || normalizar(p.descripcion).includes(q),
      )
      .sort(
        (a, b) =>
          Number(b.destacado) - Number(a.destacado) || b.creado_en.localeCompare(a.creado_en),
      );
    const desde = (filtro.pagina - 1) * filtro.limite;
    return {
      datos: lista.slice(desde, desde + filtro.limite),
      total: lista.length,
      pagina: filtro.pagina,
      limite: filtro.limite,
    };
  }

  private publico(p: ProductoAdmin): Producto {
    const { activo, origen, registrado_por, actualizado_en, ...resto } = p;
    void activo, origen, registrado_por, actualizado_en;
    return resto;
  }

  // Público: un producto activo se oculta si su categoría está oculta (sin categoría sí se ve)
  private categoriaVisible(p: ProductoAdmin): boolean {
    if (!p.categoria) return true;
    return this.categorias.some((c) => c.id === p.categoria!.id && c.activo);
  }

  async listarProductos(filtro: FiltroProductos) {
    const pagina = this.filtrar({ ...filtro, activo: true }, (p) => this.categoriaVisible(p));
    return { ...pagina, datos: pagina.datos.map((p) => this.publico(p)) };
  }

  async obtenerProducto(id: string) {
    const p = this.productos.find((x) => x.id === id && x.activo);
    return p && this.categoriaVisible(p) ? this.publico(this.conCategoria(p)) : null;
  }

  async listarCategorias() {
    return this.ordenar(this.categorias.filter((c) => c.activo));
  }

  async listarProductosAdmin(filtro: FiltroProductos) {
    return this.filtrar(filtro);
  }

  async obtenerProductoAdmin(id: string) {
    const p = this.productos.find((x) => x.id === id);
    return p ? this.conCategoria(p) : null;
  }

  async actualizarProducto(id: string, cambios: CambiosProducto) {
    const i = this.productos.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const { categoria_id, ...resto } = cambios;
    let categoria = this.productos[i].categoria;
    if (categoria_id !== undefined) {
      if (categoria_id === null) categoria = null;
      else {
        const c = this.categorias.find((x) => x.id === categoria_id);
        if (!c) throw new ReferenciaInvalidaError("La categoría no existe");
        categoria = { id: c.id, nombre: c.nombre, slug: c.slug };
      }
    }
    this.productos[i] = {
      ...this.productos[i],
      ...resto,
      categoria,
      actualizado_en: new Date().toISOString(),
    };
    return this.conCategoria(this.productos[i]);
  }

  async listarCategoriasAdmin() {
    return this.ordenar(this.categorias);
  }

  async crearCategoria(datos: NuevaCategoria) {
    if (this.categorias.some((c) => c.slug === datos.slug)) {
      throw new ConflictoError("Ya existe un registro con ese valor");
    }
    const categoria: Categoria = {
      id: randomUUID(),
      nombre: datos.nombre,
      slug: datos.slug,
      descripcion: datos.descripcion ?? null,
      orden: datos.orden ?? 0,
      activo: datos.activo ?? true,
    };
    this.categorias.push(categoria);
    return categoria;
  }

  async actualizarCategoria(id: string, cambios: CambiosCategoria) {
    const i = this.categorias.findIndex((c) => c.id === id);
    if (i < 0) return null;
    if (cambios.slug && this.categorias.some((c) => c.slug === cambios.slug && c.id !== id)) {
      throw new ConflictoError("Ya existe un registro con ese valor");
    }
    this.categorias[i] = { ...this.categorias[i], ...cambios };
    return this.categorias[i];
  }

  private ordenar(lista: Categoria[]) {
    return [...lista].sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre));
  }
}

// Datos de ejemplo para DATA_SOURCE=memoria
export function datosDeEjemplo(): { categorias: Categoria[]; productos: ProductoAdmin[] } {
  const flores: Categoria = {
    id: "8a1f0c55-1111-4c3e-9a51-000000000001",
    nombre: "Flores",
    slug: "flores",
    descripcion: null,
    orden: 1,
    activo: true,
  };
  const fiestas: Categoria = {
    id: "8a1f0c55-1111-4c3e-9a51-000000000002",
    nombre: "Decoración de fiestas",
    slug: "decoracion-de-fiestas",
    descripcion: null,
    orden: 2,
    activo: true,
  };
  const base = (n: number, datos: Partial<ProductoAdmin>): ProductoAdmin => ({
    id: `5b2e7d10-2222-4f7a-8b62-00000000000${n}`,
    nombre: "",
    descripcion: "",
    precio: 1,
    stock: null,
    destacado: false,
    categoria: null,
    imagenes: [],
    imagen_principal: null,
    creado_en: `2026-12-0${n}T15:00:00.000Z`,
    activo: true,
    origen: "whatsapp",
    registrado_por: null,
    actualizado_en: `2026-12-0${n}T15:00:00.000Z`,
    ...datos,
  });
  return {
    categorias: [flores, fiestas],
    productos: [
      base(1, {
        nombre: "Flor de fomix",
        descripcion: "Flor decorativa de 20 cm, color rosado",
        precio: 3.5,
        destacado: true,
        categoria: { id: flores.id, nombre: flores.nombre, slug: flores.slug },
      }),
      base(2, {
        nombre: "Centro de mesa de cumpleaños",
        descripcion: "Centro de mesa con globos y nombre personalizado",
        precio: 8,
        categoria: { id: fiestas.id, nombre: fiestas.nombre, slug: fiestas.slug },
      }),
      base(3, {
        nombre: "Girasol grande",
        descripcion: "Girasol de fomix de 35 cm para paredes y eventos",
        precio: 5.25,
        stock: 4,
        categoria: { id: flores.id, nombre: flores.nombre, slug: flores.slug },
      }),
    ],
  };
}
