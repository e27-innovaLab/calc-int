"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { enlaceCompartido, esCalculoGuardado, guardarCalculo, type ResultadoGuardado } from "@/lib/api-calculos";
import { useSession } from "@/lib/auth-client";
import { useCalculoStore } from "@/store/calculo-store";

/**
 * «Actualizar mi cálculo» y «Guardar como cálculo nuevo», en el panel del resumen del paso 5 (doc de UX/UI, Lotes, punto 8).
 * Solo aparecen al abrir un cálculo guardado y con la sesión iniciada: están ligados a eso. El primer guardado
 * se hace desde «Ver resumen del cálculo» («Elegí cómo guardarlo»).
 * Si la sesión venció, lo avisa. Si el cálculo es de otra persona, el servidor responde 403 y se muestra el mensaje.
 */
export function BotonGuardar() {
  const ruta = usePathname();
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoGuardado | null>(null);
  const yaGuardado = useCalculoStore((s) => esCalculoGuardado(s.calculo.id));
  const { data: sesion } = useSession();

  async function guardar(comoNuevo = false) {
    setGuardando(true);
    setResultado(await guardarCalculo(useCalculoStore.getState().calculo, { comoNuevo }));
    setGuardando(false);
  }

  if (!yaGuardado || !sesion) return null;

  return (
    // Mismo formato que el bloque «Descargar resumen» del panel. Botones secundarios: el principal del panel es el PDF.
    <div className="mt-4 flex flex-col gap-3 border-t border-gray-300 pt-4">
      <h3 className="text-xs font-bold uppercase tracking-widest text-gray-900">Cálculo guardado</h3>
      <div className="flex flex-col gap-2">
        <Boton variante="secundario" className="w-full" onClick={() => guardar()} disabled={guardando}>
          {guardando ? "Guardando…" : "Actualizar mi cálculo"}
        </Boton>
        <Boton variante="secundario" className="w-full" onClick={() => guardar(true)} disabled={guardando}>
          Guardar como cálculo nuevo
        </Boton>
      </div>

      {resultado?.ok ? (
        <Aviso tono="info" titulo={resultado.creado ? "¡Guardado!" : "Cambios guardados"}>
          Cualquiera con este link puede ver tu cálculo:{" "}
          <span className="break-all font-semibold">{enlaceCompartido(resultado.id)}</span>
        </Aviso>
      ) : resultado?.motivo === "sin_sesion" ? (
        <Aviso tono="advertencia" titulo="Necesitás iniciar sesión">
          Para guardar hace falta una cuenta.{" "}
          <Link className="underline" href={`/cuenta?volver=${encodeURIComponent(ruta)}`}>
            Iniciar sesión o crear cuenta
          </Link>
          , y después volvé acá a guardar.
        </Aviso>
      ) : resultado ? (
        <Aviso tono="advertencia" titulo="No se pudo guardar">
          {resultado.mensaje}
          {/* Qué campo tiene el problema (ej.: "precio.precioManual"): ayuda a corregirlo antes de reintentar. */}
          {resultado.detalles?.length ? (
            <ul className="mt-1 list-disc pl-5">
              {resultado.detalles.slice(0, 5).map((d) => (
                <li key={`${d.campo}-${d.mensaje}`}>
                  <code>{d.campo}</code>: {d.mensaje}
                </li>
              ))}
            </ul>
          ) : null}
        </Aviso>
      ) : null}
    </div>
  );
}
