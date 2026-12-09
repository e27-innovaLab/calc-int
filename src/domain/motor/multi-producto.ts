import Decimal from "decimal.js";

import type { Calculo, DecimalString, Id, ModoPrecio } from "@/domain/types";

import { calcularResumenCostos, importeValido } from "./costos";
import { aDecimalString } from "./decimal";
import { leerNumero } from "./numeros";
import { VARIACION_MAXIMA_PCT, VARIACION_MINIMA_PCT } from "./escenarios";

const CERO = new Decimal(0);
const UNO = new Decimal(1);
const CIEN = new Decimal(100);

export interface ConfiguracionPrecioItem {
  modo: ModoPrecio;
  margenPct: DecimalString;
  precioManual: DecimalString;
}

export interface ItemMultiProducto {
  id: Id;
  nombre: string;
  volumenMensual: DecimalString;
  costoVariableUnitario: DecimalString;
  precio?: ConfiguracionPrecioItem;
}

export interface ResultadoItemMultiProducto {
  id: Id;
  nombre: string;
  volumenMensual: DecimalString;
  costoVariableUnitario: DecimalString;
  proporcionCostoFijo: DecimalString;
  costoFijoAsignadoMensual: DecimalString;
  costoTotalMensual: DecimalString | null;
  costoUnitario: DecimalString | null;
}

export interface AnalisisPrecioItem {
  precioUnitario: DecimalString;
  contribucionUnitaria: DecimalString;
  margenResultantePct: DecimalString;
  puntoEquilibrioUnidades: DecimalString | null;
  facturacionMinima: DecimalString | null;
  viable: boolean;
}

export interface ResultadoItemConPrecio extends ResultadoItemMultiProducto {
  analisisPrecio: AnalisisPrecioItem | null;
}

export interface ResumenMultiProducto {
  costoFijoTotalMensual: DecimalString;
  volumenTotalMensual: DecimalString;
  items: ResultadoItemMultiProducto[];
  tieneImportesInvalidos: boolean;
}

export interface ResumenMultiProductoConPrecio extends Omit<ResumenMultiProducto, "items"> {
  items: ResultadoItemConPrecio[];
}

function tieneNumeroInvalido(valor: DecimalString): boolean {
  if (valor.trim() === "") return false;
  const d = leerNumero(valor);
  return !d || d.isNegative();
}

function resolverPrecioUnitario(
  precio: ConfiguracionPrecioItem | undefined,
  costoUnitario: Decimal,
): Decimal | null {
  if (!precio) return null;

  if (precio.modo === "manual") {
    const manual = leerNumero(precio.precioManual);
    return manual && manual.greaterThan(0) ? manual : null;
  }

  const margen = leerNumero(precio.margenPct);
  if (!margen || margen.isNegative() || margen.greaterThanOrEqualTo(CIEN)) return null;

  const divisor = UNO.minus(margen.dividedBy(CIEN));
  return divisor.greaterThan(0) ? costoUnitario.dividedBy(divisor) : null;
}

export function analizarPrecioItem(
  item: ResultadoItemMultiProducto,
  precioConfig?: ConfiguracionPrecioItem,
  tieneImportesInvalidos = false,
): AnalisisPrecioItem | null {
  if (tieneImportesInvalidos || !item.costoUnitario) return null;

  const costoUnitario = new Decimal(item.costoUnitario);
  const cvu = new Decimal(item.costoVariableUnitario);
  const fijoAsignado = new Decimal(item.costoFijoAsignadoMensual);
  const precioUnitario = resolverPrecioUnitario(precioConfig, costoUnitario);

  if (!precioUnitario || precioUnitario.lessThanOrEqualTo(0)) return null;

  const contribucion = precioUnitario.minus(cvu);
  const margenResultantePct = contribucion.dividedBy(precioUnitario).times(CIEN);
  const viable = contribucion.greaterThan(0);

  let puntoEquilibrioUnidades: Decimal | null = null;
  if (viable) {
    if (fijoAsignado.lessThanOrEqualTo(0)) {
      puntoEquilibrioUnidades = CERO;
    } else {
      puntoEquilibrioUnidades = fijoAsignado.dividedBy(contribucion).ceil();
    }
  }

  const facturacionMinima = puntoEquilibrioUnidades ? puntoEquilibrioUnidades.times(precioUnitario) : null;

  return {
    precioUnitario: aDecimalString(precioUnitario),
    contribucionUnitaria: aDecimalString(contribucion),
    margenResultantePct: aDecimalString(margenResultantePct),
    puntoEquilibrioUnidades: puntoEquilibrioUnidades ? aDecimalString(puntoEquilibrioUnidades) : null,
    facturacionMinima: facturacionMinima ? aDecimalString(facturacionMinima) : null,
    viable,
  };
}

export function calcularResumenMultiProducto(
  base: Pick<Calculo, "configuracion" | "costosFijos" | "costosVariables" | "costosIndirectos" | "trabajoPropio">,
  items: ItemMultiProducto[],
): ResumenMultiProducto {
  const resumenBase = calcularResumenCostos(base);
  const costoFijoTotal = new Decimal(resumenBase.costoFijoTotalMensual);

  const volumenes = items.map((item) => {
    const num = leerNumero(item.volumenMensual);
    return num && num.isPositive() && !num.isZero() ? num : CERO;
  });

  const volumenTotal = volumenes.reduce((acc, v) => acc.plus(v), CERO);
  const invalidoEnItems = items.some(
    (item) => tieneNumeroInvalido(item.volumenMensual) || tieneNumeroInvalido(item.costoVariableUnitario),
  );
  const tieneInvalidos = resumenBase.tieneImportesInvalidos || invalidoEnItems;

  const resultados: ResultadoItemMultiProducto[] = items.map((item, idx) => {
    const vol = volumenes[idx];
    const cvu = importeValido(item.costoVariableUnitario);

    const proporcion =
      items.length === 1 && vol.greaterThan(0)
        ? UNO
        : volumenTotal.greaterThan(0)
          ? vol.dividedBy(volumenTotal)
          : CERO;

    const fijoAsignado = costoFijoTotal.times(proporcion);
    const puedeCalcular = vol.greaterThan(0) && !tieneInvalidos;
    const costoTotal = puedeCalcular ? fijoAsignado.plus(cvu.times(vol)) : null;
    const costoUnitario = costoTotal ? costoTotal.dividedBy(vol) : null;

    return {
      id: item.id,
      nombre: item.nombre,
      volumenMensual: aDecimalString(vol),
      costoVariableUnitario: aDecimalString(cvu),
      proporcionCostoFijo: aDecimalString(proporcion),
      costoFijoAsignadoMensual: aDecimalString(fijoAsignado),
      costoTotalMensual: costoTotal ? aDecimalString(costoTotal) : null,
      costoUnitario: costoUnitario ? aDecimalString(costoUnitario) : null,
    };
  });

  return {
    costoFijoTotalMensual: aDecimalString(costoFijoTotal),
    volumenTotalMensual: aDecimalString(volumenTotal),
    items: resultados,
    tieneImportesInvalidos: tieneInvalidos,
  };
}

export function calcularResumenMultiProductoConPrecio(
  base: Pick<Calculo, "configuracion" | "costosFijos" | "costosVariables" | "costosIndirectos" | "trabajoPropio">,
  items: ItemMultiProducto[],
  precioPorDefecto?: ConfiguracionPrecioItem,
): ResumenMultiProductoConPrecio {
  const resumen = calcularResumenMultiProducto(base, items);

  return {
    costoFijoTotalMensual: resumen.costoFijoTotalMensual,
    volumenTotalMensual: resumen.volumenTotalMensual,
    tieneImportesInvalidos: resumen.tieneImportesInvalidos,
    items: resumen.items.map((itemRes, idx) => ({
      ...itemRes,
      analisisPrecio: analizarPrecioItem(itemRes, items[idx].precio ?? precioPorDefecto, resumen.tieneImportesInvalidos),
    })),
  };
}

export interface EscenarioMultiProductoInput {
  /** Variación porcentual en costos variables (ej. "20" para +20%, "-10" para -10%). */
  insumosPct?: DecimalString | string | number;
  /** Variación porcentual en precio de venta (ej. "10" para +10%, "-5" para -5%). */
  precioPct?: DecimalString | string | number;
  /** Variación porcentual en volumen / unidades (ej. "15" para +15%). */
  produccionPct?: DecimalString | string | number;
  /** Si es true, recalcula el prorrateo de costos fijos según el volumen simulado. */
  recalcularProrrateo?: boolean;
}

export interface ResultadoEscenarioItemMultiProducto {
  id: Id;
  nombre: string;
  volumenSimulado: DecimalString;
  costoVariableUnitarioSimulado: DecimalString;
  precioUnitarioSimulado: DecimalString;
  proporcionCostoFijo: DecimalString;
  costoFijoAsignadoMensual: DecimalString;
  costoTotalMensualSimulado: DecimalString | null;
  costoUnitarioSimulado: DecimalString | null;
  contribucionUnitariaSimulada: DecimalString;
  margenNetoPctSimulado: DecimalString | null;
  puntoEquilibrioUnidadesSimulado: DecimalString | null;
  facturacionMinimaSimulada: DecimalString | null;
  gananciaMensualSimulada: DecimalString;
  viableSimulado: boolean;
}

export interface ResumenEscenarioMultiProducto {
  costoFijoTotalMensual: DecimalString;
  volumenTotalSimulado: DecimalString;
  facturacionTotalSimulada: DecimalString;
  costoTotalMensualSimulado: DecimalString;
  gananciaMensualTotalSimulada: DecimalString;
  tieneImportesInvalidos: boolean;
  items: ResultadoEscenarioItemMultiProducto[];
}

function leerPorcentajeEscenario(
  valor: DecimalString | string | number | null | undefined,
): Decimal | null {
  if (valor === undefined || valor === null) return CERO;
  const texto = typeof valor === "number" ? String(valor) : valor;
  if (texto.trim() === "") return CERO;
  const num = leerNumero(texto);
  if (!num) return null;
  return Decimal.min(Decimal.max(num, VARIACION_MINIMA_PCT), VARIACION_MAXIMA_PCT);
}

export function simularEscenarioMultiProducto(
  resumenConPrecio: ResumenMultiProductoConPrecio,
  escenario: EscenarioMultiProductoInput = {},
): ResumenEscenarioMultiProducto {
  const insumosPct = leerPorcentajeEscenario(escenario.insumosPct);
  const precioPct = leerPorcentajeEscenario(escenario.precioPct);
  const produccionPct = leerPorcentajeEscenario(escenario.produccionPct);
  const recalcularProrrateo = Boolean(escenario.recalcularProrrateo);

  const costoFijoTotal = new Decimal(resumenConPrecio.costoFijoTotalMensual);
  let tieneInvalidos =
    resumenConPrecio.tieneImportesInvalidos ||
    !insumosPct ||
    !precioPct ||
    !produccionPct;

  const factorInsumos = insumosPct ? UNO.plus(insumosPct.dividedBy(CIEN)) : UNO;
  const factorPrecio = precioPct ? UNO.plus(precioPct.dividedBy(CIEN)) : UNO;
  const factorProduccion = produccionPct ? UNO.plus(produccionPct.dividedBy(CIEN)) : UNO;

  const preparados = resumenConPrecio.items.map((item: ResultadoItemConPrecio) => {
    const volBase = new Decimal(item.volumenMensual);
    const cvuBase = new Decimal(item.costoVariableUnitario);
    const precioBase = item.analisisPrecio ? new Decimal(item.analisisPrecio.precioUnitario) : CERO;
    const fijoBase = new Decimal(item.costoFijoAsignadoMensual);

    const volBruto = volBase.times(factorProduccion);
    const cvuBruto = cvuBase.times(factorInsumos);
    const precioBruto = precioBase.times(factorPrecio);

    if (volBruto.isNegative() || cvuBruto.isNegative() || precioBruto.isNegative()) {
      tieneInvalidos = true;
    }

    return {
      item,
      volSim: Decimal.max(CERO, volBruto),
      cvuSim: Decimal.max(CERO, cvuBruto),
      precioSim: Decimal.max(CERO, precioBruto),
      fijoBase,
    };
  });

  const volumenTotalSimulado = preparados.reduce((acc, cur) => acc.plus(cur.volSim), CERO);

  let facturacionTotalSimulada = CERO;
  let costoTotalMensualSimulado = CERO;
  let gananciaMensualTotalSimulada = CERO;

  const itemsSimulados: ResultadoEscenarioItemMultiProducto[] = preparados.map(
    ({ item, volSim, cvuSim, precioSim, fijoBase }) => {
      let proporcion = new Decimal(item.proporcionCostoFijo);
      let fijoAsignado = fijoBase;

      if (recalcularProrrateo) {
        if (preparados.length === 1 && volSim.greaterThan(0)) {
          proporcion = UNO;
        } else if (volumenTotalSimulado.greaterThan(0)) {
          proporcion = volSim.dividedBy(volumenTotalSimulado);
        } else {
          proporcion = CERO;
        }
        fijoAsignado = costoFijoTotal.times(proporcion);
      }

      const contribucion = precioSim.minus(cvuSim);
      const viableSimulado = precioSim.greaterThan(0) && contribucion.greaterThan(0);
      const margenNetoPct = precioSim.greaterThan(0)
        ? contribucion.dividedBy(precioSim).times(CIEN)
        : null;

      let puntoEquilibrioUnidades: Decimal | null = null;
      let facturacionMinima: Decimal | null = null;

      if (viableSimulado) {
        if (fijoAsignado.lessThanOrEqualTo(0)) {
          puntoEquilibrioUnidades = CERO;
          facturacionMinima = CERO;
        } else {
          const pe = fijoAsignado.dividedBy(contribucion).ceil();
          puntoEquilibrioUnidades = pe;
          facturacionMinima = pe.times(precioSim);
        }
      }

      const facturacionItem = precioSim.times(volSim);
      const costoTotalItem = fijoAsignado.plus(cvuSim.times(volSim));
      const costoUnitarioItem = volSim.greaterThan(0) ? costoTotalItem.dividedBy(volSim) : null;
      const gananciaItem = facturacionItem.minus(costoTotalItem);

      facturacionTotalSimulada = facturacionTotalSimulada.plus(facturacionItem);
      costoTotalMensualSimulado = costoTotalMensualSimulado.plus(costoTotalItem);
      gananciaMensualTotalSimulada = gananciaMensualTotalSimulada.plus(gananciaItem);

      return {
        id: item.id,
        nombre: item.nombre,
        volumenSimulado: aDecimalString(volSim),
        costoVariableUnitarioSimulado: aDecimalString(cvuSim),
        precioUnitarioSimulado: aDecimalString(precioSim),
        proporcionCostoFijo: aDecimalString(proporcion),
        costoFijoAsignadoMensual: aDecimalString(fijoAsignado),
        costoTotalMensualSimulado: volSim.greaterThan(0) ? aDecimalString(costoTotalItem) : null,
        costoUnitarioSimulado: costoUnitarioItem ? aDecimalString(costoUnitarioItem) : null,
        contribucionUnitariaSimulada: aDecimalString(contribucion),
        margenNetoPctSimulado: margenNetoPct ? aDecimalString(margenNetoPct) : null,
        puntoEquilibrioUnidadesSimulado: puntoEquilibrioUnidades
          ? aDecimalString(puntoEquilibrioUnidades)
          : null,
        facturacionMinimaSimulada: facturacionMinima ? aDecimalString(facturacionMinima) : null,
        gananciaMensualSimulada: aDecimalString(gananciaItem),
        viableSimulado,
      };
    },
  );

  return {
    costoFijoTotalMensual: aDecimalString(costoFijoTotal),
    volumenTotalSimulado: aDecimalString(volumenTotalSimulado),
    facturacionTotalSimulada: aDecimalString(facturacionTotalSimulada),
    costoTotalMensualSimulado: aDecimalString(costoTotalMensualSimulado),
    gananciaMensualTotalSimulada: aDecimalString(gananciaMensualTotalSimulada),
    tieneImportesInvalidos: tieneInvalidos,
    items: itemsSimulados,
  };
}