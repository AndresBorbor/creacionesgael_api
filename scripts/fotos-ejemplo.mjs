// Sube al Storage LOCAL las fotos de ejemplo que referencia supabase/seed_local.sql
// (filas de producto_imagenes con ruta_storage "ejemplo/…"). Son ilustraciones SVG
// generadas aquí, con el color de la categoría y el nombre del producto.
//
// Uso: npm run fotos:ejemplo   (lee .env; Supabase local debe estar corriendo)
// Se niega a correr contra cualquier Supabase que no sea local.
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? "";
const clave = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(url)) {
  console.error(`fotos:ejemplo solo funciona con Supabase local (SUPABASE_URL=${url || "vacía"}).`);
  process.exit(1);
}
if (!clave) {
  console.error("Falta SUPABASE_SERVICE_ROLE_KEY en .env (corre `npm run env:local` en la raíz).");
  process.exit(1);
}

const supabase = createClient(url, clave, { auth: { persistSession: false } });

const COLORES = {
  flores: ["#F9D3DF", "#E86A92"],
  "cajas-y-empaques": ["#FDE2C8", "#E8894A"],
  "decoracion-de-fiestas": ["#FFF1B8", "#E0A800"],
  personajes: ["#D8EEDC", "#4F9D69"],
  escolar: ["#D6E6FB", "#4A7FC1"],
  navidad: ["#F7D4D0", "#C0392B"],
  "baby-shower-y-bautizos": ["#E5DDF7", "#8E6CC9"],
  "recuerdos-y-souvenirs": ["#D3F1EF", "#2E9C95"],
  "letras-y-nombres": ["#FBE0EF", "#C2508F"],
  halloween: ["#FCDCC0", "#D35400"],
};
const SIN_CATEGORIA = ["#ECE6E0", "#8A7F76"];

const escapar = (t) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function lineas(texto, max = 16) {
  const salida = [];
  let actual = "";
  for (const palabra of texto.split(/\s+/)) {
    if ((actual + " " + palabra).trim().length > max && actual) {
      salida.push(actual);
      actual = palabra;
    } else actual = (actual + " " + palabra).trim();
  }
  if (actual) salida.push(actual);
  return salida.slice(0, 3);
}

function svg(nombre, slug, orden) {
  const [fondo, tinta] = COLORES[slug] ?? SIN_CATEGORIA;
  const giro = orden * 25;
  const texto = lineas(nombre)
    .map((l, i, todas) => {
      const y = 470 + (i - (todas.length - 1) / 2) * 44;
      return `<text x="300" y="${y}" text-anchor="middle" font-family="Fredoka, Nunito, Arial, sans-serif" font-size="38" font-weight="600" fill="${tinta}">${escapar(l)}</text>`;
    })
    .join("");
  const petalos = Array.from({ length: 6 }, (_, i) => {
    const a = ((i * 60 + giro) * Math.PI) / 180;
    return `<circle cx="${300 + Math.cos(a) * 70}" cy="${235 + Math.sin(a) * 70}" r="58" fill="${tinta}" opacity="0.85"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
<rect width="600" height="600" rx="48" fill="${fondo}"/>
<circle cx="90" cy="90" r="40" fill="#fff" opacity="0.5"/><circle cx="520" cy="540" r="60" fill="#fff" opacity="0.4"/>
${petalos}<circle cx="300" cy="235" r="52" fill="#FFF6D6"/><circle cx="300" cy="235" r="52" fill="none" stroke="#fff" stroke-width="6" opacity="0.7"/>
${texto}
<text x="300" y="565" text-anchor="middle" font-family="Nunito, Arial, sans-serif" font-size="20" fill="${tinta}" opacity="0.7">Foto de ejemplo ${orden + 1}</text>
</svg>`;
}

const { data: filas, error } = await supabase
  .from("producto_imagenes")
  .select("ruta_storage, orden, producto:productos(nombre, categoria:categorias(slug))")
  .like("ruta_storage", "ejemplo/%");
if (error) throw new Error(`No pude leer producto_imagenes: ${error.message}`);

const bucket = supabase.storage.from("productos");
let subidas = 0;
for (const fila of filas) {
  const contenido = svg(fila.producto?.nombre ?? "Producto", fila.producto?.categoria?.slug, fila.orden);
  const { error: e } = await bucket.upload(fila.ruta_storage, Buffer.from(contenido), {
    contentType: "image/svg+xml",
    upsert: true,
  });
  if (e) throw new Error(`No pude subir ${fila.ruta_storage}: ${e.message}`);
  subidas++;
}
console.log(`✔ ${subidas} fotos de ejemplo subidas al Storage local`);
