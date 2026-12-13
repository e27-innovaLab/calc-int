"use client";

import { BotonLink } from "@/components/ui/boton";
import { useSession } from "@/lib/auth-client";

import { MenuUsuario } from "./menu-usuario";

/**
 * Acceso a la cuenta en el encabezado de la portada.
 *  - Sin sesión: botón secundario «Iniciar sesión» con ícono (en celular, solo el ícono; el texto queda
 *    para lectores de pantalla, porque con el texto visible el encabezado no entra en 360 px).
 *  - Con sesión: el menú de usuario (en celular solo la inicial, por el mismo motivo).
 * Mientras se consulta la sesión reserva el lugar para que el encabezado no se mueva.
 */
export function AccesoCuenta() {
  const { data: sesion, isPending } = useSession();

  if (isPending) return <div aria-hidden="true" className="h-11 w-16 sm:w-40" />;

  if (sesion) return <MenuUsuario compacto="celular" />;

  return (
    <BotonLink href="/cuenta" variante="secundario">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-5"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
      </svg>
      <span className="sr-only sm:not-sr-only">Iniciar sesión</span>
    </BotonLink>
  );
}
