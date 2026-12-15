// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useSession } from "@/lib/auth-client";

import { InvitacionCuenta } from "./acceso-cuenta";

vi.mock("@/lib/auth-client", () => ({ useSession: vi.fn() }));

const sesion = vi.mocked(useSession);

function parrafo() {
  return screen.getByText(/¿Querés guardar tus cálculos\?/);
}

describe("InvitacionCuenta", () => {
  it("sin sesión invita a crear cuenta o iniciar sesión", () => {
    sesion.mockReturnValue({ data: null, isPending: false } as never);
    render(<InvitacionCuenta />);

    expect(parrafo()).not.toHaveClass("invisible");
    expect(screen.getByRole("link", { name: "Creá tu cuenta" })).toHaveAttribute("href", "/cuenta?modo=crear");
    expect(screen.getByRole("link", { name: "iniciá sesión" })).toHaveAttribute("href", "/cuenta");
  });

  it("con sesión queda oculta (conserva el lugar para que el hero no cambie de alto)", () => {
    sesion.mockReturnValue({ data: { user: { name: "Ana", email: "ana@correo.com" } }, isPending: false } as never);
    render(<InvitacionCuenta />);

    expect(parrafo()).toHaveClass("invisible");
  });

  it("mientras se consulta la sesión también queda oculta", () => {
    sesion.mockReturnValue({ data: null, isPending: true } as never);
    render(<InvitacionCuenta />);

    expect(parrafo()).toHaveClass("invisible");
  });
});
