import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";
import { imagenPrincipal } from "../src/repositories/catalogo.js";
import { limpiarBusqueda } from "../src/repositories/supabase.js";

describe("limpiarBusqueda", () => {
  it("quita caracteres que alteran los filtros de la base de datos", () => {
    expect(limpiarBusqueda("flor,activo.eq.false)")).toBe("floractivoeqfalse");
    expect(limpiarBusqueda("  Corazón   rosado% ")).toBe("Corazón rosado");
  });
});

describe("imagenPrincipal", () => {
  it("prefiere la marcada como principal y si no, la de menor orden", () => {
    expect(imagenPrincipal([])).toBeNull();
    expect(
      imagenPrincipal([
        { url: "https://a", orden: 0, es_principal: false },
        { url: "https://b", orden: 1, es_principal: true },
      ]),
    ).toBe("https://b");
    expect(
      imagenPrincipal([
        { url: "https://c", orden: 2, es_principal: false },
        { url: "https://d", orden: 1, es_principal: false },
      ]),
    ).toBe("https://d");
  });
});

describe("loadConfig", () => {
  const token = "x".repeat(32);

  it("exige las claves de Supabase en modo supabase", () => {
    expect(() => loadConfig({ ADMIN_API_TOKEN: token })).toThrow(/SUPABASE_URL/);
  });

  it("exige un token de administración largo", () => {
    expect(() => loadConfig({ DATA_SOURCE: "memoria", ADMIN_API_TOKEN: "corto" })).toThrow(/32/);
  });

  it("lee los orígenes de CORS", () => {
    const cfg = loadConfig({
      DATA_SOURCE: "memoria",
      ADMIN_API_TOKEN: token,
      CORS_ORIGINS: "http://localhost:5173, https://creacionesgael.vercel.app",
    });
    expect(cfg.corsOrigins).toEqual(["http://localhost:5173", "https://creacionesgael.vercel.app"]);
    expect(cfg.supabase).toBeUndefined();
  });
});
