// Garantiza que el permiso de fotos http es solo local y no llega a producción.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const supabase = join(import.meta.dirname, "..", "supabase");
const migraciones = readdirSync(join(supabase, "migrations"))
  .filter((f) => f.endsWith(".sql"))
  .map((f) => readFileSync(join(supabase, "migrations", f), "utf8"));
const config = readFileSync(join(supabase, "config.jsonc"), "utf8");

describe("URL de fotos", () => {
  it("las migraciones (lo que va a producción) exigen https://", () => {
    expect(migraciones.join("\n")).toMatch(/url\s+text not null check \(url ~ '\^https:\/\/'\)/);
  });

  it("ninguna migración acepta http", () => {
    for (const sql of migraciones) expect(sql).not.toMatch(/'\^http:/);
  });

  it("el permiso http local solo se carga como seed local, antes de los datos", () => {
    const rutas = JSON.parse(/"sql_paths":\s*(\[[^\]]*\])/.exec(config)![1]) as string[];
    expect(rutas[0]).toBe("./local/fotos_http_local.sql");
    expect(rutas).toContain("./seed_local.sql");
  });

  it("el permiso http local se limita al Storage de la máquina local", () => {
    const local = readFileSync(join(supabase, "local", "fotos_http_local.sql"), "utf8");
    expect(local).toMatch(/\^http:\/\/\(127\\\.0\\\.0\\\.1\|localhost\|host\\\.docker\\\.internal\)/);
    expect(local).toContain("/storage/v1/object/public/");
  });
});
