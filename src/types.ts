// Tipos que la API devuelve. Los nombres siguen las columnas de la base de datos.

export interface Categoria {
  id: string;
  nombre: string;
  slug: string;
  descripcion: string | null;
  orden: number;
  activo: boolean;
}

export interface CategoriaResumen {
  id: string;
  nombre: string;
  slug: string;
}

export interface Imagen {
  id: string;
  url: string;
  orden: number;
  es_principal: boolean;
}

export interface Producto {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number | null;
  destacado: boolean;
  categoria: CategoriaResumen | null;
  imagenes: Imagen[];
  imagen_principal: string | null;
  creado_en: string;
}

export interface ProductoAdmin extends Producto {
  activo: boolean;
  origen: "whatsapp" | "admin";
  registrado_por: string | null;
  actualizado_en: string;
}

export interface Pagina<T> {
  datos: T[];
  total: number;
  pagina: number;
  limite: number;
}

export interface FiltroProductos {
  pagina: number;
  limite: number;
  categoria?: string;
  q?: string;
  // Solo admin: undefined = todos
  activo?: boolean;
}

export interface CambiosProducto {
  nombre?: string;
  descripcion?: string;
  precio?: number;
  stock?: number | null;
  categoria_id?: string | null;
  activo?: boolean;
  destacado?: boolean;
}

export interface NuevaCategoria {
  nombre: string;
  slug: string;
  descripcion?: string | null;
  orden?: number;
  activo?: boolean;
}

export type CambiosCategoria = Partial<NuevaCategoria>;
