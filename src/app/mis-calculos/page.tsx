import type { Metadata } from "next";

import { Cabecera, Pie } from "@/components/calculadora/cabecera";
import { MenuUsuario } from "@/components/calculadora/menu-usuario";
import { ListaCalculos } from "@/components/mis-calculos/lista-calculos";

export const metadata: Metadata = {
  title: "Mis cálculos — Preciar",
  description: "Volvé a ver, editá, compartí o borrá los cálculos que guardaste",
  robots: { index: false, follow: false },
};

/** Pantalla «Mis cálculos»: la lista de cálculos guardados de la persona con sesión iniciada. */
export default function PaginaMisCalculos() {
  return (
    <>
      <Cabecera
        derecha={
          // Alto del botón del menú (46 px): la cabecera no crece cuando termina de cargar la sesión.
          <div className="flex min-h-11.5 min-w-0 items-center">
            <MenuUsuario />
          </div>
        }
      />
      <main id="contenido" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
        <ListaCalculos />
      </main>
      <Pie />
    </>
  );
}
