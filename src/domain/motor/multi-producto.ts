import Decimal from "decimal.js";

import type { Calculo, DecimalString, Id, ModoPrecio } from "@/domain/types";

import { calcularResumenCostos, importeValido } from "./costos";
import { aDecimalString } from "./decimal";
import { leerNumero } from "./numeros";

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