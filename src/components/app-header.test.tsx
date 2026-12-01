import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Session } from "next-auth";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/auth/[...nextauth]/actions", () => ({
  handleSignOut: vi.fn(),
}));

import AppHeader from "./app-header";

afterEach(cleanup);

describe("AppHeader", () => {
  it("affiche la marque même sans session", () => {
    render(<AppHeader session={null} />);

    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByText("Pécuniam")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Se déconnecter" }),
    ).toBeNull();
  });

  it("ouvre le menu utilisateur avec la commande de déconnexion", () => {
    const session = {
      expires: "2026-12-01T00:00:00.000Z",
      user: {
        name: "Marie Tremblay",
        email: "marie.tremblay@exemple.ca",
        image: null,
      },
    } satisfies Session;

    render(<AppHeader session={session} />);

    const trigger = screen.getByRole("button", {
      name: "marie.tremblay@exemple.ca",
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: "Se déconnecter" })).toBeNull();

    fireEvent.click(trigger);

    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(
      screen.getByRole("button", { name: "Se déconnecter" }).getAttribute("type"),
    ).toBe("submit");
  });

  it("ferme le menu avec Échap et un clic extérieur", () => {
    const session = {
      expires: "2026-12-01T00:00:00.000Z",
      user: { name: "Marie Tremblay", email: "marie@example.ca", image: null },
    } satisfies Session;

    render(<AppHeader session={session} />);
    const trigger = screen.getByRole("button", { name: "marie@example.ca" });

    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });

    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);

    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });
});