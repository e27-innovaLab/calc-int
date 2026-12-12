import Link from "next/link";
import type { ComponentProps } from "react";

type Variante = "primario" | "secundario" | "peligro" | "celeste";
type Tamano = "md" | "lg";

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700 " +
  "disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Texto, peso y relleno de cada tamaño. Van acá (y no por `className`) porque las clases se concatenan
 * sin tailwind-merge: dos clases del mismo grupo no se pisan en orden, gana la que Tailwind genera después.
 */
const TAMANOS: Record<Tamano, string> = {
  md: "px-5 py-3 text-sm font-semibold",
  /** Botones grandes de la portada (hero y cierre). */
  lg: "px-9 py-4 text-base font-medium",
};

const VARIANTES: Record<Variante, string> = {
  primario: "bg-primary-900 text-white shadow-sm hover:bg-primary-700",
  secundario: "border border-gray-400 bg-white text-gray-700 hover:bg-gray-50",
  peligro: "bg-danger-700 text-white shadow-sm hover:bg-danger-600",
  /** Solo sobre fondos oscuros (portada): celeste con texto marino. */
  celeste: "bg-accent-400 text-primary-900 shadow-sm hover:bg-primary-100",
};

export function clasesBoton(variante: Variante = "primario", extra = "", tamano: Tamano = "md"): string {
  return `${BASE} ${TAMANOS[tamano]} ${VARIANTES[variante]} ${extra}`.trim();
}

interface PropsBoton extends ComponentProps<"button"> {
  variante?: Variante;
  tamano?: Tamano;
}

export function Boton({ variante = "primario", tamano = "md", className = "", type = "button", ...resto }: PropsBoton) {
  return <button type={type} className={clasesBoton(variante, className, tamano)} {...resto} />;
}

interface PropsBotonLink extends ComponentProps<typeof Link> {
  variante?: Variante;
  tamano?: Tamano;
}

export function BotonLink({ variante = "primario", tamano = "md", className = "", ...resto }: PropsBotonLink) {
  return <Link className={clasesBoton(variante, className, tamano)} {...resto} />;
}
