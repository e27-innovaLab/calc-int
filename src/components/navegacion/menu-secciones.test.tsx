// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MenuSecciones, type Seccion } from "./menu-secciones";

const SECCIONES: readonly Seccion[] = [
  { href: "#como-funciona", texto: "Cómo funciona" },
  { href: "#preguntas", texto: "Preguntas" },
];

// jsdom no trae IntersectionObserver: este doble guarda el callback para simular el scroll.
let avisar: (entradas: Partial<IntersectionObserverEntry>[]) => void = () => {};
const desconectar = vi.fn();

beforeEach(() => {
  for (const s of SECCIONES) {
    const el = document.createElement("section");
    el.id = s.href.slice(1);
    document.body.append(el);
  }
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        avisar = (entradas) => callback(entradas as IntersectionObserverEntry[], this as never);
      }
      observe() {}
      disconnect = desconectar;
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

function entrada(id: string, isIntersecting: boolean): Partial<IntersectionObserverEntry> {
  return { target: document.getElementById(id)!, isIntersecting };
}

describe("MenuSecciones", () => {
  it("al principio no marca ninguna sección", () => {
    render(<MenuSecciones secciones={SECCIONES} />);

    expect(screen.getByRole("link", { name: "Cómo funciona" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Preguntas" })).not.toHaveAttribute("aria-current");
  });

  it("marca la sección que se está viendo y la cambia al scrollear", () => {
    render(<MenuSecciones secciones={SECCIONES} />);

    act(() => avisar([entrada("como-funciona", true)]));
    expect(screen.getByRole("link", { name: "Cómo funciona" })).toHaveAttribute("aria-current", "location");

    act(() => avisar([entrada("como-funciona", false), entrada("preguntas", true)]));
    expect(screen.getByRole("link", { name: "Cómo funciona" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Preguntas" })).toHaveAttribute("aria-current", "location");
  });

  it("fuera de las secciones del menú (hero, CTA, equipo) no marca ninguna", () => {
    render(<MenuSecciones secciones={SECCIONES} />);

    act(() => avisar([entrada("preguntas", true)]));
    act(() => avisar([entrada("preguntas", false)]));

    expect(screen.queryByRole("link", { current: "location" })).not.toBeInTheDocument();
  });

  it("deja de observar al desmontarse", () => {
    const { unmount } = render(<MenuSecciones secciones={SECCIONES} />);
    unmount();

    expect(desconectar).toHaveBeenCalled();
  });
});
