import { describe, expect, it } from "vitest";
import { calcularDensidad, formatearNumero, leerNumero } from "./densidad";

const base = {
  volumen: "1",
  unidadVolumen: "L" as const,
  envase: "133",
  unidadEnvase: "GR" as const,
  total: "899",
  unidadTotal: "GR" as const,
};

describe("leerNumero", () => {
  it("acepta punto o coma decimal", () => {
    expect(leerNumero("0.5")).toBe(0.5);
    expect(leerNumero(" 0,5 ")).toBe(0.5);
    expect(leerNumero("899")).toBe(899);
  });

  it("vacío o con letras no es un número", () => {
    expect(leerNumero("")).toBeNull();
    expect(leerNumero("12a")).toBeNull();
    expect(leerNumero("-3")).toBeNull();
  });
});

describe("calcularDensidad", () => {
  it("1 L, envase de 133 g y total de 899 g da 766 g y 0.766 g/mL", () => {
    const r = calcularDensidad(base);
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.netoGramos).toBe(766);
    expect(r.densidad).toBeCloseTo(0.766, 6);
  });

  it("convierte mililitros y kilos", () => {
    const r = calcularDensidad({
      volumen: "500",
      unidadVolumen: "ML",
      envase: "0,1",
      unidadEnvase: "KG",
      total: "0.72",
      unidadTotal: "KG",
    });
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.netoGramos).toBeCloseTo(620, 6);
    expect(r.densidad).toBeCloseTo(1.24, 6);
  });

  it("cada peso con su unidad: envase en gramos y lleno en kilos", () => {
    const r = calcularDensidad({
      ...base,
      volumen: "4",
      envase: "286",
      unidadEnvase: "GR",
      total: "3.526",
      unidadTotal: "KG",
    });
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.netoGramos).toBeCloseTo(3240, 6);
    expect(r.densidad).toBeCloseTo(0.81, 6);
  });

  it("compara los pesos ya pasados a gramos", () => {
    // 286 kg de envase contra 4.286 kg lleno: error, aunque 4.286 < 286 "a simple vista" también.
    expect(
      calcularDensidad({ ...base, envase: "286", unidadEnvase: "KG", total: "4.286", unidadTotal: "KG" }).estado,
    ).toBe("error");
    // 900 g de envase contra 1 kg lleno: vale, aunque 1 < 900 como número.
    expect(
      calcularDensidad({ ...base, envase: "900", unidadEnvase: "GR", total: "1", unidadTotal: "KG" }).estado,
    ).toBe("ok");
  });

  it("no dice nada mientras falta un dato", () => {
    expect(calcularDensidad({ ...base, total: "" }).estado).toBe("incompleto");
  });

  it("avisa si un dato no es un número", () => {
    expect(calcularDensidad({ ...base, envase: "13x" }).estado).toBe("error");
  });

  it("el volumen no puede ser 0", () => {
    expect(calcularDensidad({ ...base, volumen: "0" }).estado).toBe("error");
  });

  it("el total tiene que pesar más que el envase", () => {
    expect(calcularDensidad({ ...base, total: "133" }).estado).toBe("error");
    expect(calcularDensidad({ ...base, total: "100" }).estado).toBe("error");
  });
});

describe("formatearNumero", () => {
  it("redondea y saca los ceros sobrantes", () => {
    expect(formatearNumero(0.766, 3)).toBe("0.766");
    expect(formatearNumero(1.2, 3)).toBe("1.2");
    expect(formatearNumero(0.76649, 3)).toBe("0.766");
  });
});
