import { NextResponse } from "next/server";
import { z } from "zod";

import {
  calcularResumenMultiProducto,
  calcularResumenMultiProductoConPrecio,
  simularEscenarioMultiProducto,
} from "@/domain/motor/multi-producto";
import { detallesDeZod, errorJson, leerJsonLimitado } from "@/server/http";

const importe = z
  .string()
  .regex(/^(-?\d{1,15}(\.\d{1,10})?)?$/, "Importe inválido: usá punto decimal y solo números.");

const variacionPct = z.union([
  z.string().regex(/^(-?\d{1,4}(\.\d{1,10})?)?$/, "Porcentaje inválido."),
  z.number().finite(),
]);

const id = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, "Id inválido.");

const configPrecio = z.object({
  modo: z.enum(["margen", "manual"]),
  margenPct: importe.default(""),
  precioManual: importe.default(""),
});

const itemMultiProducto = z.object({
  id,
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(200),
  volumenMensual: importe,
  costoVariableUnitario: importe,
  precio: configPrecio.optional(),
});

const costoFijoSchema = z.object({
  id,
  nombre: z.string().max(200),
  categoria: z.literal("fijo").default("fijo"),
  monto: importe,
  frecuencia: z.enum(["semanal", "mensual", "anual"]),
});

const costoIndirectoSchema = z.object({
  id,
  nombre: z.string().max(200),
  categoria: z.literal("indirecto").default("indirecto"),
  monto: importe,
  frecuencia: z.enum(["semanal", "mensual", "anual"]),
});

const costoVariableSchema = z.object({
  id,
  nombre: z.string().max(200),
  categoria: z.literal("variable").default("variable"),
  montoUnitario: importe,
  base: z.enum(["unidad", "lote"]).optional(),
});

const escenarioSchema = z
  .object({
    insumosPct: variacionPct.optional(),
    precioPct: variacionPct.optional(),
    produccionPct: variacionPct.optional(),
    recalcularProrrateo: z.boolean().optional(),
  })
  .optional();

const esquemaMultiProducto = z.object({
  calculo: z.object({
    configuracion: z.object({
      tipo: z.enum(["producto", "servicio"]).default("producto"),
      ruta: z.enum(["lotes", "unidad", "reventa"]).default("reventa"),
      nombre: z.string().max(80).default(""),
      moneda: z.literal("ARS").default("ARS"),
      unidadVenta: z.string().max(60).default("unidad"),
      unidadesPorLote: importe.default("1"),
      lotes: importe.default("1"),
      volumenMensual: importe.default(""),
    }),
    costosFijos: z.array(costoFijoSchema).default([]),
    costosIndirectos: z.array(costoIndirectoSchema).default([]),
    costosVariables: z.array(costoVariableSchema).default([]),
    trabajoPropio: z
      .object({
        incluir: z.boolean().default(false),
        horasPorLote: importe.default(""),
        horasMensuales: importe.default(""),
        valorHora: importe.default(""),
        sueldoMensual: importe.default(""),
        modoSueldo: z.enum(["fijo", "horas"]).default("fijo"),
        horasAlMes: importe.default(""),
      })
      .default({
        incluir: false,
        horasPorLote: "",
        horasMensuales: "",
        valorHora: "",
        sueldoMensual: "",
        modoSueldo: "fijo",
        horasAlMes: "",
      }),
  }),
  items: z.array(itemMultiProducto).min(1, "Agregá al menos un producto."),
  precioPorDefecto: configPrecio.optional(),
  escenario: escenarioSchema,
});

/**
 * POST /api/calculos/multi-producto
 * Calcula el prorrateo de costos fijos, costo unitario, análisis de precio (Paso 4)
 * y, si se envía `escenario`, la proyección de simulación (Paso 5).
 */
export async function POST(request: Request) {
  try {
    const cuerpo = await leerJsonLimitado(request);
    if (!cuerpo.ok) return cuerpo.respuesta;

    const validado = esquemaMultiProducto.safeParse(cuerpo.datos);
    if (!validado.success) {
      return errorJson(
        400,
        "datos_invalidos",
        "Los datos del cálculo multi-producto no son válidos.",
        detallesDeZod(validado.error),
      );
    }

    const tienePrecio =
      Boolean(validado.data.precioPorDefecto) ||
      validado.data.items.some((item) => Boolean(item.precio));

    const resumen = calcularResumenMultiProductoConPrecio(
      validado.data.calculo,
      validado.data.items,
      validado.data.precioPorDefecto,
    );

    const simulacion = validado.data.escenario
      ? simularEscenarioMultiProducto(resumen, validado.data.escenario)
      : null;

    return NextResponse.json({ resumen, simulacion }, { status: 200 });
  } catch (error) {
    console.error("POST /api/calculos/multi-producto", error);
    return errorJson(500, "error_interno", "No pudimos calcular el resumen multi-producto.");
  }
}