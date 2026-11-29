"use server";

import { signIn, signOut } from "@/app/api/auth/[...nextauth]/auth";
import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { connectToDatabase } from "@/lib/db";
import { isValidEmail, normalizeEmail } from "@/lib/email";
import User, { findUserByEmail } from "@/models/user";

export type AuthenticationResult = {
  status: "idle" | "invalid" | "error";
  message: string;
};

const invalidCredentialsMessage =
  "Adresse courriel ou mot de passe invalide. Vérifiez vos identifiants et réessayez.";

const authenticationErrorMessage =
  "La connexion est temporairement indisponible. Réessayez dans quelques instants.";

export async function authenticate(
  _previousState: AuthenticationResult,
  formData: FormData,
): Promise<AuthenticationResult> {
  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return { status: "invalid", message: invalidCredentialsMessage };
  }

  try {
    await signIn("credentials", {
      email: normalizeEmail(email),
      password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return error.type === "CredentialsSignin"
        ? { status: "invalid", message: invalidCredentialsMessage }
        : { status: "error", message: authenticationErrorMessage };
    }

    throw error;
  }

  return { status: "idle", message: "" };
}

export type RegistrationResult = {
  status: "idle" | "validation" | "duplicate" | "error" | "success";
  message: string;
};

const duplicateEmailMessage =
  "Nous n'avons pas pu traiter votre demande. Vérifiez vos informations ou essayez de vous connecter.";

export async function registerAccount(
  _previousState: RegistrationResult,
  formData: FormData,
): Promise<RegistrationResult> {
  const emailValue = formData.get("email");
  const password = formData.get("password");

  if (
    typeof emailValue !== "string" ||
    typeof password !== "string" ||
    !emailValue.trim() ||
    !password
  ) {
    return {
      status: "validation",
      message: "Veuillez saisir une adresse courriel et un mot de passe.",
    };
  }

  const email = normalizeEmail(emailValue);
  if (!isValidEmail(email)) {
    return {
      status: "validation",
      message: "Entrez une adresse courriel valide.",
    };
  }

  if (password.length < 4) {
    return {
      status: "validation",
      message: "Le mot de passe doit contenir au moins 4 caractères.",
    };
  }

  try {
    await connectToDatabase();

    if (await findUserByEmail(email)) {
      return { status: "duplicate", message: duplicateEmailMessage };
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    await User.create({ email, password: hashedPassword });
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      return { status: "duplicate", message: duplicateEmailMessage };
    }

    return {
      status: "error",
      message: "Nous n'avons pas pu créer votre compte. Réessayez.",
    };
  }

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        status: "error",
        message:
          "Votre compte a été créé, mais la connexion automatique a échoué. Revenez à la connexion pour réessayer.",
      };
    }

    throw error;
  }

  return {
    status: "success",
    message: "Compte créé avec succès.",
  };
}

function isDuplicateEmailError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }

  if (error.code !== 11000) {
    return false;
  }

  return (
    ("keyPattern" in error && hasEmailKey(error.keyPattern)) ||
    ("keyValue" in error && hasEmailKey(error.keyValue))
  );
}

function hasEmailKey(value: unknown): boolean {
  return typeof value === "object" && value !== null && "email" in value;
}

export async function handleSignOut() {
  await signOut({ redirectTo: "/" });
}