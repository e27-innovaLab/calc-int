"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { signOut, useSession } from "@/lib/auth-client";

/**
 * Cuándo se ve solo la inicial, sin el nombre (que queda para lectores de pantalla):
 *  - `true`: siempre (la cabecera de la calculadora no tiene lugar para el nombre al lado de los 5 pasos).
 *  - `"celular"`: solo en celular; desde `sm` aparece el nombre (cabecera de la portada).
 *  - `false`: nunca.
 */
type Compacto = boolean | "celular";

function clasesNombre(compacto: Compacto): string {
  // Entre `lg` y `xl` el nombre se corta antes: ahí la portada suma los enlaces a las secciones y no entraba en una fila.
  if (compacto === "celular") return "sr-only sm:not-sr-only sm:truncate lg:max-w-20 xl:max-w-none";
  return compacto ? "sr-only" : "truncate";
}

/**
 * Acceso a la cuenta en la parte superior derecha del recorrido.
 * Con sesión (Figma «Home-UsuarioRegistrado»): botón con la inicial y el nombre que despliega
 * «Mis cálculos», «Ajustes» y «Cerrar sesión». Sin sesión: invita a iniciar sesión.
 * «Iniciar sesión» lleva a /cuenta y, al terminar, vuelve a la pantalla donde estaba la persona.
 */
export function MenuUsuario({ compacto = false }: { compacto?: Compacto }) {
  const { data: sesion, isPending } = useSession();
  const ruta = usePathname();
  if (isPending) return null;

  if (!sesion) {
    // Figma (doc de UX/UI, punto 7): botón con ícono, del mismo estilo que «Reiniciar», no un link de texto.
    return (
      <Link
        href={`/cuenta?volver=${encodeURIComponent(ruta)}`}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-primary-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4 shrink-0"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
        </svg>
        <span className="whitespace-nowrap">Iniciar sesión</span>
      </Link>
    );
  }

  return <Desplegable nombre={sesion.user.name || sesion.user.email} compacto={compacto} />;
}

// Sin color de texto: lo pone cada opción (sin tailwind-merge, dos `text-*` juntos no se pisan en orden).
const CLASES_OPCION =
  "flex min-h-12 w-full items-center px-4 text-left text-sm hover:bg-gray-50 " +
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700";

function Desplegable({ nombre, compacto }: { nombre: string; compacto: Compacto }) {
  const router = useRouter();
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const inicial = nombre.trim().charAt(0).toUpperCase() || "?";

  // Se cierra al hacer clic afuera o con Escape (y el foco vuelve al botón).
  useEffect(() => {
    if (!abierto) return;
    function alClic(e: MouseEvent) {
      if (contenedor.current && !contenedor.current.contains(e.target as Node)) setAbierto(false);
    }
    function alTeclear(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    }
    document.addEventListener("mousedown", alClic);
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("mousedown", alClic);
      document.removeEventListener("keydown", alTeclear);
    };
  }, [abierto]);

  async function alCerrarSesion() {
    setAbierto(false);
    await signOut();
    router.push("/");
  }

  return (
    <div ref={contenedor} className="relative">
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-controls={`${id}-menu`}
        onClick={() => setAbierto((v) => !v)}
        className="flex min-h-11 max-w-48 items-center gap-2 rounded-lg border border-gray-300 bg-white py-1.5 pr-2.5 pl-1.5 text-sm font-semibold text-gray-900 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700"
      >
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-900 text-sm font-bold text-white">
          {inicial}
        </span>
        <span className={clasesNombre(compacto)}>{nombre}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4 shrink-0 text-gray-700"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
        <span className="sr-only">, menú de la cuenta</span>
      </button>
      {abierto ? (
        <ul
          id={`${id}-menu`}
          className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-lg"
        >
          <li>
            <Link href="/mis-calculos" onClick={() => setAbierto(false)} className={`${CLASES_OPCION} text-gray-900`}>
              Mis cálculos
            </Link>
          </li>
          <li>
            <Link href="/ajustes" onClick={() => setAbierto(false)} className={`${CLASES_OPCION} text-gray-900`}>
              Ajustes
            </Link>
          </li>
          <li className="border-t border-gray-200">
            <button type="button" onClick={alCerrarSesion} className={`${CLASES_OPCION} text-danger-700`}>
              Cerrar sesión
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}
