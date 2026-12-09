import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";

import { CONFIGURACION_INICIAL, type Calculo } from "@/domain/types";

import {
  analizarPrecioItem,
  calcularResumenMultiProducto,
  calcularResumenMultiProductoConPrecio,
  simularEscenarioMultiProducto,
  type ItemMultiProducto,
} from "./multi-producto";

type Entrada = Pick<
  Calculo,
  "configuracion" | "costosFijos" | "costosVariables" | "costosIndirectos" | "trabajoPropio"
>;

function kioscoBase(costoFijoMensual = "200000"): Entrada {
  return {
    configuracion: {
      ...CONFIGURACION_INICIAL,
      ruta: "reventa",
      nombre: "Kiosco",
      volumenMensual: "100",
    },
    costosFijos: [
      { id: "f1", nombre: "Alquiler", categoria: "fijo", monto: costoFijoMensual, frecuencia: "mensual" },
    ],
    costosIndirectos: [],
    trabajoPropio: {
      incluir: false,
      horasPorLote: "",
      horasMensuales: "",
      valorHora: "",
      sueldoMensual: "",
      modoSueldo: "fijo",
      horasAlMes: "",
    },
    costosVariables: [],
  };
}

const dec = (v: string | null, d = 2) => new Decimal(v ?? "0").toDecimalPlaces(d).toFixed(d);

describe("multi-producto: prorrateo de costos fijos", () => {
  it("con un solo producto absorbe el 100 % del costo fijo mensual", () => {
    const items: ItemMultiProducto[] = [
      { id: "p1", nombre: "Coca 500ml", volumenMensual: "100", costoVariableUnitario: "1000" },
    ];

    const r = calcularResumenMultiProducto(kioscoBase("200000"), items);

    expect(r.costoFijoTotalMensual).toBe("200000");
    expect(r.volumenTotalMensual).toBe("100");
    expect(r.items[0].proporcionCostoFijo).toBe("1");
    expect(r.items[0].costoFijoAsignadoMensual).toBe("200000");
    // 200.000 fijos + (100 * 1.000 variables) = 300.000 -> 3.000 por unidad
    expect(r.items[0].costoTotalMensual).toBe("300000");
    expect(r.items[0].costoUnitario).toBe("3000");
    expect(r.tieneImportesInvalidos).toBe(false);
  });

  it("con varios productos prorratea el costo fijo según el volumen mensual de cada uno", () => {
    // Fijos: $100.000/mes. Total unidades: 300 + 100 = 400.
    // Alfajor: 300/400 = 0.75 ($75.000 fijos) + 300 * $500 = $225.000 -> $750/u.
    // Agua:    100/400 = 0.25 ($25.000 fijos) + 100 * $800 = $105.000 -> $1.050/u.
    const items: ItemMultiProducto[] = [
      { id: "alfajor", nombre: "Alfajor simple", volumenMensual: "300", costoVariableUnitario: "500" },
      { id: "agua", nombre: "Agua mineral", volumenMensual: "100", costoVariableUnitario: "800" },
    ];

    const r = calcularResumenMultiProducto(kioscoBase("100000"), items);

    expect(r.volumenTotalMensual).toBe("400");
    expect(r.items[0].proporcionCostoFijo).toBe("0.75");
    expect(r.items[0].costoFijoAsignadoMensual).toBe("75000");
    expect(r.items[0].costoTotalMensual).toBe("225000");
    expect(r.items[0].costoUnitario).toBe("750");

    expect(r.items[1].proporcionCostoFijo).toBe("0.25");
    expect(r.items[1].costoFijoAsignadoMensual).toBe("25000");
    expect(r.items[1].costoTotalMensual).toBe("105000");
    expect(r.items[1].costoUnitario).toBe("1050");
  });

  it("maneja decimales sin perder precisión", () => {
    // Fijos: $10.000/mes. Volúmenes: 200 y 100 -> 2/3 y 1/3
    const items: ItemMultiProducto[] = [
      { id: "a", nombre: "Caramelo", volumenMensual: "200", costoVariableUnitario: "10" },
      { id: "b", nombre: "Chicle", volumenMensual: "100", costoVariableUnitario: "20" },
    ];

    const r = calcularResumenMultiProducto(kioscoBase("10000"), items);

    expect(dec(r.items[0].costoUnitario)).toBe("43.33");
    expect(dec(r.items[1].costoUnitario)).toBe("53.33");
  });
});

describe("multi-producto: casos borde y validaciones", () => {
  it("si un ítem tiene volumen 0 no calcula su costo total ni unitario", () => {
    const items: ItemMultiProducto[] = [
      { id: "p1", nombre: "Producto sin ventas", volumenMensual: "0", costoVariableUnitario: "500" },
      { id: "p2", nombre: "Producto activo", volumenMensual: "100", costoVariableUnitario: "500" },
    ];

    const r = calcularResumenMultiProducto(kioscoBase("50000"), items);

    expect(r.items[0].costoTotalMensual).toBeNull();
    expect(r.items[0].costoUnitario).toBeNull();
    expect(r.items[1].costoUnitario).toBe("1000");
  });

  it("marca tieneImportesInvalidos y no calcula totales si hay valores negativos o no numéricos", () => {
    const items: ItemMultiProducto[] = [
      { id: "p1", nombre: "Item inválido", volumenMensual: "-10", costoVariableUnitario: "500" },
    ];

    const r = calcularResumenMultiProducto(kioscoBase("50000"), items);

    expect(r.tieneImportesInvalidos).toBe(true);
    expect(r.items[0].costoTotalMensual).toBeNull();
    expect(r.items[0].costoUnitario).toBeNull();
  });
});

describe("multi-producto: precio y punto de equilibrio por ítem (paso 4)", () => {
  it("calcula contribución, equilibrio redondeado hacia arriba y facturación mínima por producto", () => {
    // Fijos: $100.000/mes. Alfajor: 300 u., CVU $500 -> fijo asignado $75.000, costo unitario $750.
    // Con precio manual $1.000: contribución $500, equilibrio = 75.000 / 500 = 150 u. -> $150.000.
    const items: ItemMultiProducto[] = [
      {
        id: "alfajor",
        nombre: "Alfajor simple",
        volumenMensual: "300",
        costoVariableUnitario: "500",
        precio: { modo: "manual", margenPct: "", precioManual: "1000" },
      },
      {
        id: "agua",
        nombre: "Agua mineral",
        volumenMensual: "100",
        costoVariableUnitario: "800",
        precio: { modo: "manual", margenPct: "", precioManual: "1200" },
      },
    ];

    const r = calcularResumenMultiProductoConPrecio(kioscoBase("100000"), items);

    expect(r.items[0].analisisPrecio).toEqual({
      precioUnitario: "1000",
      contribucionUnitaria: "500",
      margenResultantePct: "50",
      puntoEquilibrioUnidades: "150",
      facturacionMinima: "150000",
      viable: true,
    });

    // Agua: fijo asignado $25.000, CVU $800, precio $1.200 -> contribución $400 -> 25.000 / 400 = 62.5 -> 63 u. -> $75.600.
    expect(r.items[1].analisisPrecio).toEqual({
      precioUnitario: "1200",
      contribucionUnitaria: "400",
      margenResultantePct: "33.333333333333333333",
      puntoEquilibrioUnidades: "63",
      facturacionMinima: "75600",
      viable: true,
    });
  });

  it("marca viable: false y equilibrio null si el precio no supera el costo variable unitario", () => {
    const items: ItemMultiProducto[] = [
      {
        id: "p1",
        nombre: "Producto a pérdida",
        volumenMensual: "100",
        costoVariableUnitario: "800",
        precio: { modo: "manual", margenPct: "", precioManual: "700" },
      },
    ];

    const r = calcularResumenMultiProductoConPrecio(kioscoBase("50000"), items);
    expect(r.items[0].analisisPrecio?.viable).toBe(false);
    expect(r.items[0].analisisPrecio?.contribucionUnitaria).toBe("-100");
    expect(r.items[0].analisisPrecio?.puntoEquilibrioUnidades).toBeNull();
    expect(r.items[0].analisisPrecio?.facturacionMinima).toBeNull();
  });

  it("soporta precio calculado por margen sobre ventas", () => {
    const items: ItemMultiProducto[] = [
      {
        id: "p1",
        nombre: "Gaseosa",
        volumenMensual: "100",
        costoVariableUnitario: "500",
        precio: { modo: "margen", margenPct: "25", precioManual: "" },
      },
    ];

    // Fijo $50.000, vol 100 -> costoUnitario = 1.000. Margen 25% -> 1.000 / 0.75 = 1.333,3333...
    const r = calcularResumenMultiProductoConPrecio(kioscoBase("50000"), items);
    expect(dec(r.items[0].analisisPrecio?.precioUnitario ?? null)).toBe("1333.33");
    expect(r.items[0].analisisPrecio?.viable).toBe(true);
  });
});

describe("multi-producto: simulación de escenarios (paso 5)", () => {
  it("calcula variaciones porcentuales en insumos y precio y la ganancia mensual por ítem y total", () => {
    const items: ItemMultiProducto[] = [
      {
        id: "alfajor",
        nombre: "Alfajor simple",
        volumenMensual: "300",
        costoVariableUnitario: "500",
        precio: { modo: "manual", margenPct: "", precioManual: "1000" },
      },
      {
        id: "agua",
        nombre: "Agua mineral",
        volumenMensual: "100",
        costoVariableUnitario: "800",
        precio: { modo: "manual", margenPct: "", precioManual: "1200" },
      },
    ];

    const base = calcularResumenMultiProductoConPrecio(kioscoBase("100000"), items);
    const sim = simularEscenarioMultiProducto(base, {
      insumosPct: "20",
      precioPct: "10",
      produccionPct: "0",
    });

    expect(sim.items[0].costoVariableUnitarioSimulado).toBe("600");
    expect(sim.items[0].precioUnitarioSimulado).toBe("1100");
    expect(sim.items[0].contribucionUnitariaSimulada).toBe("500");
    expect(sim.items[0].puntoEquilibrioUnidadesSimulado).toBe("150");
    expect(sim.items[0].gananciaMensualSimulada).toBe("75000");
    expect(sim.items[0].viableSimulado).toBe(true);

    expect(sim.items[1].costoVariableUnitarioSimulado).toBe("960");
    expect(sim.items[1].precioUnitarioSimulado).toBe("1320");
    expect(sim.items[1].contribucionUnitariaSimulada).toBe("360");
    expect(sim.items[1].puntoEquilibrioUnidadesSimulado).toBe("70");
    expect(sim.items[1].gananciaMensualSimulada).toBe("11000");
    expect(sim.items[1].viableSimulado).toBe(true);

    expect(sim.volumenTotalSimulado).toBe("400");
    expect(sim.facturacionTotalSimulada).toBe("462000");
    expect(sim.costoTotalMensualSimulado).toBe("376000");
    expect(sim.gananciaMensualTotalSimulada).toBe("86000");
    expect(sim.tieneImportesInvalidos).toBe(false);
  });

  it("permite recalcular el prorrateo si cambia el volumen simulado y recalcularProrrateo es true", () => {
    // Base: fijos $100.000, volúmenes 300 y 100 (proporciones 0.75 y 0.25).
    // Con produccionPct: "100": volúmenes 600 y 200 (total 800), proporciones 0.75 y 0.25.
    const items: ItemMultiProducto[] = [
      {
        id: "alfajor",
        nombre: "Alfajor simple",
        volumenMensual: "300",
        costoVariableUnitario: "500",
        precio: { modo: "manual", margenPct: "", precioManual: "1000" },
      },
      {
        id: "agua",
        nombre: "Agua mineral",
        volumenMensual: "100",
        costoVariableUnitario: "800",
        precio: { modo: "manual", margenPct: "", precioManual: "1200" },
      },
    ];

    const base = calcularResumenMultiProductoConPrecio(kioscoBase("100000"), items);
    const sim = simularEscenarioMultiProducto(base, {
      produccionPct: "100",
      recalcularProrrateo: true,
    });

    expect(sim.volumenTotalSimulado).toBe("800");
    expect(sim.items[0].volumenSimulado).toBe("600");
    expect(sim.items[0].proporcionCostoFijo).toBe("0.75");
    expect(sim.items[1].volumenSimulado).toBe("200");
    expect(sim.items[1].proporcionCostoFijo).toBe("0.25");
  });

  it("marca viableSimulado: false y equilibrio null si el escenario deja la contribución en cero o negativa", () => {
    const items: ItemMultiProducto[] = [
      {
        id: "p1",
        nombre: "Producto ajustado",
        volumenMensual: "100",
        costoVariableUnitario: "800",
        precio: { modo: "manual", margenPct: "", precioManual: "1000" },
      },
    ];

    const base = calcularResumenMultiProductoConPrecio(kioscoBase("50000"), items);
    // Si suben insumos +50% (CVU -> 1200) y el precio queda en 1000, contribución = -200.
    const sim = simularEscenarioMultiProducto(base, { insumosPct: "50" });

    expect(sim.items[0].viableSimulado).toBe(false);
    expect(sim.items[0].contribucionUnitariaSimulada).toBe("-200");
    expect(sim.items[0].puntoEquilibrioUnidadesSimulado).toBeNull();
    expect(sim.items[0].facturacionMinimaSimulada).toBeNull();
  });

  it("limita las variaciones porcentuales al rango de -50 % a +100 %", () => {
    const items: ItemMultiProducto[] = [
      {
        id: "p1",
        nombre: "Producto base",
        volumenMensual: "100",
        costoVariableUnitario: "500",
        precio: { modo: "manual", margenPct: "", precioManual: "1000" },
      },
    ];

    const base = calcularResumenMultiProductoConPrecio(kioscoBase("50000"), items);
    const arriba = simularEscenarioMultiProducto(base, { precioPct: "500" });
    const topeArriba = simularEscenarioMultiProducto(base, { precioPct: "100" });
    expect(arriba.items[0].precioUnitarioSimulado).toBe(topeArriba.items[0].precioUnitarioSimulado);

    const abajo = simularEscenarioMultiProducto(base, { insumosPct: "-90" });
    const topeAbajo = simularEscenarioMultiProducto(base, { insumosPct: "-50" });
    expect(abajo.items[0].costoVariableUnitarioSimulado).toBe(topeAbajo.items[0].costoVariableUnitarioSimulado);
  });
});