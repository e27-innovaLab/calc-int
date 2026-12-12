"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { BotonLink } from "@/components/ui/boton";
import { signOut, useSession } from "@/lib/auth-client";

const ENLACE =
  "rounded text-sm font-semibold text-primary-700 underline-offset-4 hover:underline " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700";

/**
 * Acceso a la cuenta en el encabezado de la portada.
 *  - Sin sesión: botón secundario «Iniciar sesión» con ícono (en celular, solo el ícono; el texto queda
 *    para lectores de pantalla, porque con el texto visible el encabezado no entra en 360 px).
 *  - Con sesión: «Mis cálculos» y «Cerrar sesión».
 * Mientras se consulta la sesión reserva el lugar para que el encabezado no se mueva.
 */
export function AccesoCuenta() {
  const router = useRouter();
  const { data: sesion, isPending } = useSession();

  if (isPending) return <div aria-hidden="true" className="h-11 w-16 sm:w-40" />;

  if (sesion) {
    return (
      <div className="flex items-center gap-4">
        <Link href="/mis-calculos" className={ENLACE}>
          Mis cálculos
        </Link>
        <button
          type="button"
          className={`${ENLACE} min-h-11`}
          onClick={async () => {
            await signOut();
            router.refresh();
          }}
        >
          Cerrar sesión
        </button>
      </div>
    );
  }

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
