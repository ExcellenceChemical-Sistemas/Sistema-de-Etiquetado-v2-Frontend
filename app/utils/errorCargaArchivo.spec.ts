import { describe, expect, it } from "vitest";
import { archivoQueFallo } from "./errorCargaArchivo";

const origen = "https://gestion.example.dev";

describe("archivoQueFallo", () => {
  it("saca la dirección de un import dinámico que falló", () => {
    expect(
      archivoQueFallo(
        "Failed to fetch dynamically imported module: https://gestion.example.dev/_nuxt/C_sEuJn8.js",
        origen,
      ),
    ).toBe("https://gestion.example.dev/_nuxt/C_sEuJn8.js");
  });

  it("acepta una ruta relativa, como la del CSS", () => {
    expect(archivoQueFallo("Unable to preload CSS for /_nuxt/entry.abc.css", origen)).toBe(
      "https://gestion.example.dev/_nuxt/entry.abc.css",
    );
  });

  it("ignora otros sitios y lo que no es de /_nuxt/", () => {
    expect(
      archivoQueFallo("Failed to fetch dynamically imported module: https://otro.dev/_nuxt/a.js", origen),
    ).toBeNull();
    expect(archivoQueFallo("Failed to fetch https://gestion.example.dev/api/lotes", origen)).toBeNull();
    expect(archivoQueFallo("Algo salió mal", origen)).toBeNull();
  });
});
