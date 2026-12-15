/**
 * Estilo de los botones de selección (Figma; doc de UX/UI, Lotes, puntos 2 y 4): pestañas del paso 2 y del paso 4
 * y el período de referencia del paso 1. El azul marino lleno queda solo para la acción principal de cada página.
 *  - Elegida: fondo celeste claro, borde celeste y texto marino.
 *  - No elegida: fondo blanco con borde gris.
 * En celular, menos relleno a los costados: en 360 px «Mensual» con el tilde no entraba en su botón.
 * Sin color de fondo en la base: lo pone cada estado (sin tailwind-merge, dos `bg-*` juntos no se pisan en orden).
 */
const BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-semibold sm:gap-2 sm:px-4 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600";

export function clasesSeleccion(elegida: boolean): string {
  return `${BASE} ${elegida ? "border-accent-400 bg-primary-100 text-primary-900" : "border-gray-300 bg-white text-gray-900 hover:bg-gray-50"}`;
}

/** Tilde de la opción elegida (como en Figma), para las opciones que no tienen ícono propio. Es decorativo. */
export function TildeSeleccion() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4 shrink-0"
    >
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}
