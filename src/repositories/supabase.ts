import { createClient, type PostgrestError, type SupabaseClient } from "@supabase/supabase-js";
import type {
  CambiosCategoria,
  CambiosProducto,
  Categoria,
  FiltroProductos,
  Imagen,
  NuevaCategoria,
  Pagina,
  Producto,
  ProductoAdmin,
} from "../types.js";
import {
  ConflictoError,
  ReferenciaInvalidaError,
  imagenPrincipal,
  type CatalogoRepository,
} from "./catalogo.js";

const CAMPOS_PRODUCTO =
  "id, nombre, descripcion, precio, stock, destacado, activo, origen, registrado_por, creado_en, actualizado_en, " +
  "imagenes:producto_imagenes(id, url, orden, es_principal)";

const CAMPOS_CATEGORIA = "id, nombre, slug, descripcion, orden, activo";

interface FilaProducto {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number | string;
  stock: number | null;
  destacado: boolean;
  activo: boolean;
  origen: "whatsapp" | "admin";
  registrado_por: string | null;
  creado_en: string;
  actualizado_en: string;
  categoria: { id: string; nombre: string; slug: string } | null;
  imagenes: Imagen[] | null;
}

function aProductoAdmin(fila: FilaProducto): ProductoAdmin {
  const imagenes = [...(fila.imagenes ?? [])].sort((a, b) => a.orden - b.orden);
  return {
    id: fila.id,
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    precio: Number(fila.precio),
    stock: fila.stock,
    destacado: fila.destacado,
    categoria: fila.categoria,
    imagenes,
    imagen_principal: imagenPrincipal(imagenes),
    creado_en: fila.creado_en,
    activo: fila.activo,
    origen: fila.origen,
    registrado_por: fila.registrado_por,
    actualizado_en: fila.actualizado_en,
  };
}

function aProductoPublico(fila: FilaProducto): Producto {
  const { activo, origen, registrado_por, actualizado_en, ...publico } = aProductoAdmin(fila);
  void activo, origen, registrado_por, actualizado_en;
  return publico;
}

function lanzar(error: PostgrestError): never {
  if (error.code === "23505") throw new ConflictoError("Ya existe un registro con ese valor");
  if (error.code === "23503") throw new ReferenciaInvalidaError("La categoría no existe");
  throw new Error(`Error de base de datos: ${error.message}`);
}

// Quita caracteres que tienen significado en los filtros de PostgREST
export function limpiarBusqueda(q: string): string {
  return q.replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s+/g, " ").trim();
}

export class SupabaseCatalogoRepository implements CatalogoRepository {
  // publico usa la clave anon (RLS activo); admin usa la service role
  private readonly publico: SupabaseClient;
  private readonly admin: SupabaseClient;

  constructor(cfg: { url: string; anonKey: string; serviceRoleKey: string }) {
    const opciones = { auth: { persistSession: false, autoRefreshToken: false } };
    this.publico = createClient(cfg.url, cfg.anonKey, opciones);
    this.admin = createClient(cfg.url, cfg.serviceRoleKey, opciones);
  }

  // Filtro PostgREST para el catálogo público: sin categoría, o con una categoría activa.
  // Así un producto activo de una categoría oculta no aparece en la web.
  // (Con RLS la clave anon solo ve las categorías activas.)
  private async filtroCategoriaVisible(): Promise<string> {
    const { data, error } = await this.publico.from("categorias").select("id").eq("activo", true);
    if (error) lanzar(error);
    const ids = (data as { id: string }[]).map((c) => c.id);
    return ids.length ? `categoria_id.is.null,categoria_id.in.(${ids.join(",")})` : "categoria_id.is.null";
  }

  /** `visibles`: condición de filtroCategoriaVisible (solo catálogo público). */
  private consultaProductos(cliente: SupabaseClient, filtro: FiltroProductos, visibles?: string) {
    const joinCategoria = filtro.categoria
      ? "categoria:categorias!inner(id, nombre, slug)"
      : "categoria:categorias(id, nombre, slug)";
    let consulta = cliente
      .from("productos")
      .select(`${CAMPOS_PRODUCTO}, ${joinCategoria}`, { count: "exact" });

    if (filtro.categoria) consulta = consulta.eq("categoria.slug", filtro.categoria);
    if (filtro.activo !== undefined) consulta = consulta.eq("activo", filtro.activo);
    const q = filtro.q ? limpiarBusqueda(filtro.q) : "";
    const busqueda = q ? `nombre.ilike.%${q}%,descripcion.ilike.%${q}%` : "";
    // Un solo parámetro "or" (PostgREST no admite repetirlo): búsqueda Y categoría visible
    if (busqueda && visibles) consulta = consulta.or(`and(or(${busqueda}),or(${visibles}))`);
    else if (busqueda || visibles) consulta = consulta.or(busqueda || visibles!);

    const desde = (filtro.pagina - 1) * filtro.limite;
    return consulta
      .order("destacado", { ascending: false })
      .order("creado_en", { ascending: false })
      .range(desde, desde + filtro.limite - 1);
  }

  async listarProductos(filtro: FiltroProductos): Promise<Pagina<Producto>> {
    const visibles = await this.filtroCategoriaVisible();
    const { data, error, count } = await this.consultaProductos(
      this.publico,
      { ...filtro, activo: true },
      visibles,
    );
    if (error) lanzar(error);
    return {
      datos: (data as unknown as FilaProducto[]).map(aProductoPublico),
      total: count ?? 0,
      pagina: filtro.pagina,
      limite: filtro.limite,
    };
  }

  async obtenerProducto(id: string): Promise<Producto | null> {
    const visibles = await this.filtroCategoriaVisible();
    const { data, error } = await this.publico
      .from("productos")
      .select(`${CAMPOS_PRODUCTO}, categoria:categorias(id, nombre, slug)`)
      .eq("id", id)
      .eq("activo", true)
      .or(visibles)
      .maybeSingle();
    if (error) lanzar(error);
    return data ? aProductoPublico(data as unknown as FilaProducto) : null;
  }

  async listarCategorias(): Promise<Categoria[]> {
    const { data, error } = await this.publico
      .from("categorias")
      .select(CAMPOS_CATEGORIA)
      .eq("activo", true)
      .order("orden")
      .order("nombre");
    if (error) lanzar(error);
    return data as Categoria[];
  }

  async listarProductosAdmin(filtro: FiltroProductos): Promise<Pagina<ProductoAdmin>> {
    const { data, error, count } = await this.consultaProductos(this.admin, filtro);
    if (error) lanzar(error);
    return {
      datos: (data as unknown as FilaProducto[]).map(aProductoAdmin),
      total: count ?? 0,
      pagina: filtro.pagina,
      limite: filtro.limite,
    };
  }

  async obtenerProductoAdmin(id: string): Promise<ProductoAdmin | null> {
    const { data, error } = await this.admin
      .from("productos")
      .select(`${CAMPOS_PRODUCTO}, categoria:categorias(id, nombre, slug)`)
      .eq("id", id)
      .maybeSingle();
    if (error) lanzar(error);
    return data ? aProductoAdmin(data as unknown as FilaProducto) : null;
  }

  async actualizarProducto(id: string, cambios: CambiosProducto): Promise<ProductoAdmin | null> {
    const { data, error } = await this.admin
      .from("productos")
      .update(cambios)
      .eq("id", id)
      .select(`${CAMPOS_PRODUCTO}, categoria:categorias(id, nombre, slug)`)
      .maybeSingle();
    if (error) lanzar(error);
    return data ? aProductoAdmin(data as unknown as FilaProducto) : null;
  }

  async listarCategoriasAdmin(): Promise<Categoria[]> {
    const { data, error } = await this.admin
      .from("categorias")
      .select(CAMPOS_CATEGORIA)
      .order("orden")
      .order("nombre");
    if (error) lanzar(error);
    return data as Categoria[];
  }

  async crearCategoria(datos: NuevaCategoria): Promise<Categoria> {
    const { data, error } = await this.admin
      .from("categorias")
      .insert(datos)
      .select(CAMPOS_CATEGORIA)
      .single();
    if (error) lanzar(error);
    return data as Categoria;
  }

  async actualizarCategoria(id: string, cambios: CambiosCategoria): Promise<Categoria | null> {
    const { data, error } = await this.admin
      .from("categorias")
      .update(cambios)
      .eq("id", id)
      .select(CAMPOS_CATEGORIA)
      .maybeSingle();
    if (error) lanzar(error);
    return (data as Categoria) ?? null;
  }
}
