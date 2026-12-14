// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Ayuda } from "./ayuda";

/** Simula el ancho de la pantalla y dónde quedaría el globo centrado debajo del «?» (jsdom no calcula posiciones). */
function pantallaYGlobo(ancho: number, left: number, right: number) {
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(ancho);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left, right } as DOMRect);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Ayuda", () => {
  it("se abre al hacer clic y muestra el texto y el ejemplo", async () => {
    render(<Ayuda sobre="gastos fijos" texto="Lo que pagás todos los meses." ejemplo="alquiler." />);

    await userEvent.click(screen.getByRole("button", { name: "Ayuda: gastos fijos" }));

    expect(screen.getByRole("tooltip")).toHaveTextContent("Lo que pagás todos los meses.Ej: alquiler.");
  });

  it("se cierra al tocar afuera", async () => {
    render(
      <>
        <p>Afuera</p>
        <Ayuda sobre="gastos fijos" texto="Texto" />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Ayuda: gastos fijos" }));
    expect(screen.getByRole("tooltip")).toBeInTheDocument();

    await userEvent.click(screen.getByText("Afuera"));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("si entra en la pantalla, queda centrado debajo del «?»", async () => {
    pantallaYGlobo(1280, 500, 756);
    render(<Ayuda sobre="gastos fijos" texto="Texto" />);

    await userEvent.click(screen.getByRole("button", { name: "Ayuda: gastos fijos" }));

    expect(screen.getByRole("tooltip").style.getPropertyValue("--corrimiento")).toBe("0px");
  });

  it("si se sale por la derecha, se corre hacia adentro y deja 16 px de margen", async () => {
    pantallaYGlobo(360, 200, 456);
    render(<Ayuda sobre="costos indirectos" texto="Texto" />);

    await userEvent.click(screen.getByRole("button", { name: "Ayuda: costos indirectos" }));

    // 360 - 16 - 456 = -112
    expect(screen.getByRole("tooltip").style.getPropertyValue("--corrimiento")).toBe("-112px");
  });

  it("si se sale por la izquierda, se corre hacia adentro y deja 16 px de margen", async () => {
    pantallaYGlobo(360, -40, 216);
    render(<Ayuda sobre="margen" texto="Texto" />);

    await userEvent.click(screen.getByRole("button", { name: "Ayuda: margen" }));

    expect(screen.getByRole("tooltip").style.getPropertyValue("--corrimiento")).toBe("56px");
  });
});
