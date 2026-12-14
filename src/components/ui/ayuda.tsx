"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

interface PropsAyuda {
  /** Qué explica. Lenguaje simple. */
  texto: string;
  /** Ejemplo concreto, opcional. */
  ejemplo?: string;
  /** Nombre del dato que se explica (para el lector de pantalla). */
  sobre: string;
}

/** Distancia mínima entre el globo y los bordes de la pantalla. */
const MARGEN = 16;

/**
 * Ícono «?» con explicación. Se abre con clic o toque, foco o mouse y se cierra con Escape o al salir:
 * funciona con teclado y lector de pantalla.
 * El globo se centra debajo del «?»; si así se saldría de la pantalla (celular, «?» cerca de un borde),
 * se corre hacia adentro lo justo. Se mide antes de pintar, así no se ve el salto.
 */
export function Ayuda({ texto, ejemplo, sobre }: PropsAyuda) {
  const [abierta, setAbierta] = useState(false);
  const id = useId();
  const globo = useRef<HTMLSpanElement>(null);
  const contenedor = useRef<HTMLSpanElement>(null);

  // Se cierra al tocar o hacer clic afuera. No alcanza con el blur: Safari de iPhone no le da foco al botón al tocarlo.
  useEffect(() => {
    if (!abierta) return;
    function alTocarAfuera(e: PointerEvent) {
      if (contenedor.current && !contenedor.current.contains(e.target as Node)) setAbierta(false);
    }
    document.addEventListener("pointerdown", alTocarAfuera);
    return () => document.removeEventListener("pointerdown", alTocarAfuera);
  }, [abierta]);

  useLayoutEffect(() => {
    const el = globo.current;
    if (!abierta || !el) return;
    const { left, right } = el.getBoundingClientRect();
    // clientWidth y no innerWidth: en celular, innerWidth crece si algo se sale de la pantalla (justo este globo).
    const ancho = document.documentElement.clientWidth;
    let corrimiento = 0;
    if (right > ancho - MARGEN) corrimiento = ancho - MARGEN - right;
    if (left + corrimiento < MARGEN) corrimiento = MARGEN - left;
    el.style.setProperty("--corrimiento", `${corrimiento}px`);
  }, [abierta]);

  return (
    // Hover solo con mouse: en celular, al terminar un toque el navegador dispara un «salir» que cerraba el globo.
    <span
      ref={contenedor}
      className="relative inline-flex"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setAbierta(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setAbierta(false);
      }}
    >
      <button
        type="button"
        aria-label={`Ayuda: ${sobre}`}
        aria-expanded={abierta}
        aria-describedby={abierta ? id : undefined}
        // Abre, no alterna: el foco y el hover ya lo abrieron justo antes del clic; si el clic alternara, lo cerraría.
        // Se cierra al tocar o hacer clic afuera, al salir del botón con el teclado, con Escape o al salir el mouse.
        onClick={() => setAbierta(true)}
        onFocus={() => setAbierta(true)}
        onBlur={() => setAbierta(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setAbierta(false);
        }}
        className="relative inline-flex size-6 items-center justify-center rounded-full bg-gray-200 text-xs font-bold text-gray-700 before:absolute before:-inset-2.5 before:content-[''] hover:bg-gray-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary-600"
      >
        ?
      </button>
      {abierta ? (
        <span
          ref={globo}
          id={id}
          role="tooltip"
          className="absolute left-1/2 top-full z-10 mt-2 w-64 max-w-[calc(100vw-2rem)] translate-x-[calc(-50%+var(--corrimiento,0px))] rounded-xl bg-gray-900 p-3 text-left text-sm font-normal leading-snug text-white shadow-lg"
        >
          {texto}
          {ejemplo ? <span className="mt-2 block text-sm text-gray-200">Ej: {ejemplo}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
