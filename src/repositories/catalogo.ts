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

// Contrato de acceso a datos. Hay una versión con Supabase y otra en memoria
// (para pruebas y para desarrollar el frontend sin base de datos).
export interface CatalogoRepository {
  // Público: solo lo activo
  listarProductos(filtro: FiltroProductos): Promise<Pagina<Producto>>;
  obtenerProducto(id: string): Promise<Producto | null>;
  listarCategorias(): Promise<Categoria[]>;

  // Administración
  listarProductosAdmin(filtro: FiltroProductos): Promise<Pagina<ProductoAdmin>>;
  obtenerProductoAdmin(id: string): Promise<ProductoAdmin | null>;
  actualizarProducto(id: string, cambios: CambiosProducto): Promise<ProductoAdmin | null>;
  listarCategoriasAdmin(): Promise<Categoria[]>;
  crearCategoria(datos: NuevaCategoria): Promise<Categoria>;
  actualizarCategoria(id: string, cambios: CambiosCategoria): Promise<Categoria | null>;
}

// Error de datos que el cliente puede corregir (por ejemplo, slug repetido)
export class ConflictoError extends Error {}
export class ReferenciaInvalidaError extends Error {}

export function imagenPrincipal(imagenes: { url: string; orden: number; es_principal: boolean }[]) {
  if (imagenes.length === 0) return null;
  const principal = imagenes.find((i) => i.es_principal);
  if (principal) return principal.url;
  return [...imagenes].sort((a, b) => a.orden - b.orden)[0].url;
}
