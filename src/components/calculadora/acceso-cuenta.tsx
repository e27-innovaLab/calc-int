"use client";

import Link from "next/link";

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

const CLASES_ENLACE_HERO =
  "rounded font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Invitación a crear cuenta o iniciar sesión, debajo del botón principal del hero de la portada.
 * Con sesión no tiene sentido, así que no se muestra. Mientras se consulta la sesión tampoco, para no
 * mostrarla y sacarla. En los dos casos queda `invisible` (no `null`): conserva su lugar y el hero no
 * cambia de alto cuando termina de cargar. `invisible` también la saca del foco y de los lectores de pantalla.
 */
export function InvitacionCuenta() {
  const { data: sesion, isPending } = useSession();
  const oculta = isPending || Boolean(sesion);

  return (
    <p className={`text-sm text-white ${oculta ? "invisible" : ""}`}>
      ¿Querés guardar tus cálculos?{" "}
      <Link href="/cuenta?modo=crear" className={CLASES_ENLACE_HERO}>
        Creá tu cuenta
      </Link>{" "}
      o{" "}
      <Link href="/cuenta" className={CLASES_ENLACE_HERO}>
        iniciá sesión
      </Link>
      .
    </p>
  );
}
