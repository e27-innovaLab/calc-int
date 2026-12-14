"use client";

import { useEffect, useState } from "react";

import { RESERVA_SEMIBOLD } from "@/components/ui/reserva-semibold";

export type Seccion = { href: `#${string}`; texto: string };

/**
 * Línea imaginaria a la altura del 30 % de la pantalla (una franja de 1 % de alto).
 * La sección del menú que la cruza es la que se marca como activa.
 */
const FRANJA = "-30% 0px -69% 0px";

/**
 * Menú de anclas del header de la portada (Figma, punto 1 del doc de UX/UI).
 * Hover: semibold sin mover a los vecinos (RESERVA_SEMIBOLD).
 * Activo: la sección que se está viendo al scrollear, en semibold (como el hover) y con subrayado azul Preciar de 2 px,
 * remates redondeados y el ancho del texto. Azul y no celeste (UX/UI, 14/12): el celeste sobre el crema no llegaba al contraste 3:1.
 * Fuera de esas secciones (hero, CTA, equipo) no se marca ninguna.
 */
export function MenuSecciones({ secciones }: { secciones: readonly Seccion[] }) {
  const [activa, setActiva] = useState<string | null>(null);

  useEffect(() => {
    const elementos = secciones
      .map((s) => document.getElementById(s.href.slice(1)))
      .filter((el): el is HTMLElement => el !== null);
    if (elementos.length === 0 || typeof IntersectionObserver === "undefined") return;

    // Secciones que cruzan la franja ahora; gana la primera en el orden del menú.
    const visibles = new Set<string>();
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) visibles.add(entrada.target.id);
          else visibles.delete(entrada.target.id);
        }
        const primera = secciones.find((s) => visibles.has(s.href.slice(1)));
        setActiva(primera ? primera.href : null);
      },
      { rootMargin: FRANJA },
    );
    for (const el of elementos) observador.observe(el);
    return () => observador.disconnect();
  }, [secciones]);

  return (
    <nav aria-label="Secciones" className="hidden lg:block">
      <ul className="flex items-center gap-8 text-sm font-medium text-gray-900">
        {secciones.map((s) => {
          const esActiva = s.href === activa;
          return (
            <li key={s.href}>
              <a
                href={s.href}
                data-text={s.texto}
                aria-current={esActiva ? "location" : undefined}
                className={`${RESERVA_SEMIBOLD} items-center rounded hover:font-semibold ${esActiva ? "font-semibold" : ""} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700`}
              >
                {/* El subrayado va en el span: así mide lo mismo que el texto (sin la reserva del semibold). */}
                <span
                  className={
                    esActiva
                      ? "relative after:absolute after:inset-x-0 after:-bottom-1.5 after:h-0.5 after:rounded-full after:bg-primary-900 after:content-['']"
                      : undefined
                  }
                >
                  {s.texto}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
