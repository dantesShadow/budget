import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  registerAccount: vi.fn(),
}));

vi.mock("@/app/api/auth/[...nextauth]/actions", () => ({
  authenticate: mocks.authenticate,
  registerAccount: mocks.registerAccount,
}));

import AuthForm from "./auth-form";

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("AuthForm", () => {
  it("permet de passer de la connexion à la création de compte", () => {
    render(<AuthForm />);

    expect(screen.getByRole("heading", { name: "Connexion" })).toBeTruthy();
    expect(screen.getByLabelText("Mot de passe").getAttribute("autocomplete")).toBe(
      "current-password",
    );

    fireEvent.click(screen.getByRole("button", { name: "Créer un compte" }));

    expect(
      screen.getByRole("heading", { name: "Créez votre compte" }),
    ).toBeTruthy();
    expect(screen.getByLabelText("Mot de passe").getAttribute("minlength")).toBe(
      "4",
    );
    expect(screen.getByLabelText("Mot de passe").getAttribute("autocomplete")).toBe(
      "new-password",
    );

    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(screen.getByRole("heading", { name: "Connexion" })).toBeTruthy();
  });

  it("affiche l'erreur serveur et conserve les champs saisis", async () => {
    mocks.registerAccount.mockResolvedValue({
      status: "error",
      message: "Nous n'avons pas pu créer votre compte. Réessayez.",
    });
    render(<AuthForm />);

    fireEvent.click(screen.getByRole("button", { name: "Créer un compte" }));
    fireEvent.change(screen.getByLabelText("Adresse courriel"), {
      target: { value: "test@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Mot de passe"), {
      target: { value: "secret" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));

    await waitFor(() => {
      expect(
        screen.getByRole("alert").textContent,
      ).toBe("Nous n'avons pas pu créer votre compte. Réessayez.");
    });
    expect(screen.getByLabelText("Adresse courriel")).toHaveProperty(
      "value",
      "test@example.com",
    );
    expect(screen.getByLabelText("Mot de passe")).toHaveProperty(
      "value",
      "secret",
    );

    const [, formData] = mocks.registerAccount.mock.calls[0];
    expect(formData.get("email")).toBe("test@example.com");
    expect(formData.get("password")).toBe("secret");
  });

  it("affiche une erreur de connexion sans effacer les identifiants", async () => {
    mocks.authenticate.mockResolvedValue({
      status: "invalid",
      message:
        "Adresse courriel ou mot de passe invalide. Vérifiez vos identifiants et réessayez.",
    });
    render(<AuthForm />);

    fireEvent.change(screen.getByLabelText("Adresse courriel"), {
      target: { value: "test@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Mot de passe"), {
      target: { value: "wrong-password" },
    });
    const form = screen.getByLabelText("Adresse courriel").closest("form");
    const submitButton = form?.querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    );
    if (!submitButton) throw new Error("Le bouton de connexion est introuvable.");
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(
        "Adresse courriel ou mot de passe invalide. Vérifiez vos identifiants et réessayez.",
      );
    });
    expect(screen.getByLabelText("Adresse courriel")).toHaveProperty(
      "value",
      "test@example.com",
    );
    expect(screen.getByLabelText("Mot de passe")).toHaveProperty(
      "value",
      "wrong-password",
    );
  });
});
