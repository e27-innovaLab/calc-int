import type { Metadata } from "next";

import { Cabecera, Pie } from "@/components/calculadora/cabecera";
import { MenuUsuario } from "@/components/calculadora/menu-usuario";
import { FormularioAjustes } from "@/components/ajustes/formulario-ajustes";

export const metadata: Metadata = {
  title: "Ajustes — Preciar",
  description: "Cambiá el nombre de tu cuenta",
  robots: { index: false, follow: false },
};

/** Pantalla «Ajustes» (Figma): nombre y email de la cuenta. «Cerrar sesión» está solo en el menú de usuario. */
export default function PaginaAjustes() {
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
      <main id="contenido" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
        <FormularioAjustes />
      </main>
      <Pie />
    </>
  );
}
