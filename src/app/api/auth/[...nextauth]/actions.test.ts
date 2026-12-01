import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "next-auth";

const mocks = vi.hoisted(() => ({
  connectToDatabase: vi.fn(),
  createUser: vi.fn(),
  findUserByEmail: vi.fn(),
  hash: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  connectToDatabase: mocks.connectToDatabase,
}));
vi.mock("@/models/user", () => ({
  default: {
    create: mocks.createUser,
  },
  findUserByEmail: mocks.findUserByEmail,
}));
vi.mock("bcryptjs", () => ({
  default: {
    hash: mocks.hash,
  },
}));
vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));
vi.mock("@/app/api/auth/[...nextauth]/auth", () => ({
  signIn: mocks.signIn,
  signOut: mocks.signOut,
}));

import {
  authenticate,
  handleSignOut,
  registerAccount,
  type AuthenticationResult,
  type RegistrationResult,
} from "./actions";

const initialState: RegistrationResult = { status: "idle", message: "" };
const initialAuthenticationState: AuthenticationResult = {
  status: "idle",
  message: "",
};

function createFormData(email?: string, password?: string): FormData {
  const formData = new FormData();
  if (email !== undefined) formData.set("email", email);
  if (password !== undefined) formData.set("password", password);
  return formData;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.connectToDatabase.mockResolvedValue(undefined);
  mocks.findUserByEmail.mockResolvedValue(null);
  mocks.createUser.mockResolvedValue({});
  mocks.hash.mockImplementation(async (password: string) => `hashed:${password}`);
  mocks.signIn.mockResolvedValue(undefined);
  mocks.signOut.mockResolvedValue(undefined);
});

describe("handleSignOut", () => {
  it("termine la session et redirige vers la page d’accueil", async () => {
    await handleSignOut();

    expect(mocks.signOut).toHaveBeenCalledWith({ redirectTo: "/" });
  });

  it("laisse remonter l’erreur de redirection de NextAuth", async () => {
    const redirectError = new Error("NEXT_REDIRECT");
    mocks.signOut.mockRejectedValue(redirectError);

    await expect(handleSignOut()).rejects.toBe(redirectError);
  });
});

describe("registerAccount", () => {
  it("normalise aussi le courriel lors d'une connexion", async () => {
    const result = await authenticate(
      initialAuthenticationState,
      createFormData(" Test@Example.com ", "pass"),
    );

    expect(mocks.signIn).toHaveBeenCalledWith("credentials", {
      email: "test@example.com",
      password: "pass",
      redirectTo: "/dashboard",
    });
    expect(result).toEqual({ status: "idle", message: "" });
  });

  it("retourne un message générique pour des identifiants invalides", async () => {
    mocks.signIn.mockRejectedValue(
      Object.assign(new AuthError("CredentialsSignin"), {
        type: "CredentialsSignin",
      }),
    );

    const result = await authenticate(
      initialAuthenticationState,
      createFormData("unknown@example.com", "wrong-password"),
    );

    expect(result).toEqual({
      status: "invalid",
      message:
        "Adresse courriel ou mot de passe invalide. Vérifiez vos identifiants et réessayez.",
    });
    expect(JSON.stringify(result)).not.toContain("unknown@example.com");
    expect(JSON.stringify(result)).not.toContain("wrong-password");
  });

  it("signale autrement une erreur Auth.js sans en exposer les détails", async () => {
    mocks.signIn.mockRejectedValue(new AuthError("internal detail"));

    const result = await authenticate(
      initialAuthenticationState,
      createFormData("test@example.com", "pass"),
    );

    expect(result).toEqual({
      status: "error",
      message:
        "La connexion est temporairement indisponible. Réessayez dans quelques instants.",
    });
  });

  it("laisse remonter les erreurs de contrôle comme une redirection", async () => {
    const redirectError = new Error("NEXT_REDIRECT");
    mocks.signIn.mockRejectedValue(redirectError);

    await expect(
      authenticate(
        initialAuthenticationState,
        createFormData("test@example.com", "pass"),
      ),
    ).rejects.toBe(redirectError);
  });

  it.each([
    ["courriel manquant", createFormData(undefined, "pass")],
    ["mot de passe manquant", createFormData("test@example.com")],
    ["courriel vide", createFormData("  ", "pass")],
    ["mot de passe vide", createFormData("test@example.com", "")],
  ])("refuse un %s sans contacter la base", async (_description, formData) => {
    const result = await registerAccount(initialState, formData);

    expect(result.status).toBe("validation");
    expect(mocks.connectToDatabase).not.toHaveBeenCalled();
    expect(mocks.createUser).not.toHaveBeenCalled();
  });

  it("refuse un courriel invalide", async () => {
    const result = await registerAccount(
      initialState,
      createFormData("pas-une-adresse", "pass"),
    );

    expect(result).toMatchObject({
      status: "validation",
      message: "Entrez une adresse courriel valide.",
    });
    expect(mocks.connectToDatabase).not.toHaveBeenCalled();
  });

  it("refuse un mot de passe de trois caractères", async () => {
    const result = await registerAccount(
      initialState,
      createFormData("test@example.com", "abc"),
    );

    expect(result).toMatchObject({
      status: "validation",
      message: "Le mot de passe doit contenir au moins 4 caractères.",
    });
    expect(mocks.hash).not.toHaveBeenCalled();
    expect(mocks.createUser).not.toHaveBeenCalled();
  });

  it("normalise le courriel, hache le mot de passe et connecte au dashboard", async () => {
    const result = await registerAccount(
      initialState,
      createFormData("  Test@Example.com ", "pass"),
    );

    expect(mocks.findUserByEmail).toHaveBeenCalledWith("test@example.com");
    expect(mocks.hash).toHaveBeenCalledWith("pass", 12);
    expect(mocks.createUser).toHaveBeenCalledWith({
      email: "test@example.com",
      password: "hashed:pass",
    });
    expect(mocks.createUser.mock.calls[0][0].password).not.toBe("pass");
    expect(mocks.signIn).toHaveBeenCalledWith("credentials", {
      email: "test@example.com",
      password: "pass",
      redirectTo: "/dashboard",
    });
    expect(result).toEqual({
      status: "success",
      message: "Compte créé avec succès.",
    });
    expect(JSON.stringify(result)).not.toContain("pass");
  });

  it("refuse un courriel déjà utilisé avec le message convenu", async () => {
    mocks.findUserByEmail.mockResolvedValue({ _id: "existing-user" });

    const result = await registerAccount(
      initialState,
      createFormData("test@example.com", "pass"),
    );

    expect(result).toEqual({
      status: "duplicate",
      message:
        "Nous n'avons pas pu traiter votre demande. Vérifiez vos informations ou essayez de vous connecter.",
    });
    expect(mocks.hash).not.toHaveBeenCalled();
    expect(mocks.createUser).not.toHaveBeenCalled();
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("traite une collision d'index unique comme un doublon", async () => {
    mocks.createUser.mockRejectedValue(
      Object.assign(new Error("duplicate"), {
        code: 11000,
        keyPattern: { email: 1 },
      }),
    );

    const result = await registerAccount(
      initialState,
      createFormData("test@example.com", "pass"),
    );

    expect(result.status).toBe("duplicate");
    expect(result.message).toBe(
      "Nous n'avons pas pu traiter votre demande. Vérifiez vos informations ou essayez de vous connecter.",
    );
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("retourne une erreur réessayable sans exposer le mot de passe", async () => {
    mocks.createUser.mockRejectedValue(new Error("database details"));

    const result = await registerAccount(
      initialState,
      createFormData("test@example.com", "secret"),
    );

    expect(result).toEqual({
      status: "error",
      message: "Nous n'avons pas pu créer votre compte. Réessayez.",
    });
    expect(JSON.stringify(result)).not.toContain("secret");
    expect(JSON.stringify(result)).not.toContain("database details");
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("signale que le compte existe si l'auto-connexion échoue", async () => {
    mocks.signIn.mockRejectedValue(new AuthError("sign in failed"));

    const result = await registerAccount(
      initialState,
      createFormData("test@example.com", "pass"),
    );

    expect(result).toEqual({
      status: "error",
      message:
        "Votre compte a été créé, mais la connexion automatique a échoué. Revenez à la connexion pour réessayer.",
    });
    expect(mocks.createUser).toHaveBeenCalledOnce();
  });
});
