"use client";

import { useActionState, useState } from "react";
import {
  authenticate,
  registerAccount,
  type AuthenticationResult,
  type RegistrationResult,
} from "@/app/api/auth/[...nextauth]/actions";

const initialAuthenticationResult: AuthenticationResult = {
  status: "idle",
  message: "",
};

const initialRegistrationResult: RegistrationResult = {
  status: "idle",
  message: "",
};

const inputClassName =
  "w-full min-h-11 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500";

type AuthMode = "login" | "register";

export default function AuthForm() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const registering = mode === "register";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4 font-sans text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8">
        <div
          className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1"
          role="group"
          aria-label="Mode d’authentification"
        >
          <button
            type="button"
            aria-pressed={!registering}
            onClick={() => setMode("login")}
            className={`min-h-10 rounded-lg px-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
              registering
                ? "text-slate-400 hover:text-slate-100"
                : "bg-slate-800 text-slate-50"
            }`}
          >
            Se connecter
          </button>
          <button
            type="button"
            aria-pressed={registering}
            onClick={() => setMode("register")}
            className={`min-h-10 rounded-lg px-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
              registering
                ? "bg-slate-800 text-slate-50"
                : "text-slate-400 hover:text-slate-100"
            }`}
          >
            Créer un compte
          </button>
        </div>

        <h1 className="mb-2 text-center text-2xl font-bold text-slate-100">
          {registering ? "Créez votre compte" : "Connexion"}
        </h1>
        <p className="mb-6 text-center text-sm leading-6 text-slate-400">
          {registering
            ? "Quelques instants pour commencer à gérer votre budget."
            : "Entrez vos identifiants pour accéder à votre espace."}
        </p>

        {registering ? (
          <RegistrationForm
            email={email}
            password={password}
            onEmailChange={setEmail}
            onPasswordChange={setPassword}
          />
        ) : (
          <LoginForm
            email={email}
            password={password}
            onEmailChange={setEmail}
            onPasswordChange={setPassword}
          />
        )}
      </section>
    </main>
  );
}

function LoginForm({
  email,
  password,
  onEmailChange,
  onPasswordChange,
}: {
  email: string;
  password: string;
  onEmailChange: (email: string) => void;
  onPasswordChange: (password: string) => void;
}) {
  const [state, formAction, pending] = useActionState(
    authenticate,
    initialAuthenticationResult,
  );

  return (
    <form action={formAction} aria-busy={pending} className="grid gap-4">
      <div className="grid gap-1.5">
        <label
          htmlFor="login-email"
          className="text-sm font-semibold text-slate-300"
        >
          Adresse courriel
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
          placeholder="nom@exemple.com"
          className={inputClassName}
        />
      </div>

      <div className="grid gap-1.5">
        <label
          htmlFor="login-password"
          className="text-sm font-semibold text-slate-300"
        >
          Mot de passe
        </label>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => onPasswordChange(event.target.value)}
          placeholder="••••••••"
          className={inputClassName}
        />
      </div>

      {state.status !== "idle" && (
        <p
          role="alert"
          aria-live="polite"
          aria-atomic="true"
          className="text-sm leading-5 text-rose-300"
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-1 min-h-11 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Connexion en cours…" : "Se connecter"}
      </button>
    </form>
  );
}

function RegistrationForm({
  email,
  password,
  onEmailChange,
  onPasswordChange,
}: {
  email: string;
  password: string;
  onEmailChange: (email: string) => void;
  onPasswordChange: (password: string) => void;
}) {
  const [state, formAction, pending] = useActionState(
    registerAccount,
    initialRegistrationResult,
  );

  return (
    <form
      action={formAction}
      aria-busy={pending}
      className="grid gap-4"
    >
      <div className="grid gap-1.5">
        <label
          htmlFor="register-email"
          className="text-sm font-semibold text-slate-300"
        >
          Adresse courriel
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
          placeholder="nom@exemple.com"
          className={inputClassName}
        />
      </div>

      <div className="grid gap-1.5">
        <label
          htmlFor="register-password"
          className="text-sm font-semibold text-slate-300"
        >
          Mot de passe
        </label>
        <input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={4}
          required
          value={password}
          onChange={(event) => onPasswordChange(event.target.value)}
          placeholder="••••••••"
          className={inputClassName}
        />
        <p className="text-xs text-slate-400">Au moins 4 caractères.</p>
      </div>

      {state.status !== "idle" && (
        <p
          role={state.status === "success" ? "status" : "alert"}
          aria-live="polite"
          aria-atomic="true"
          className={`text-sm leading-5 ${
            state.status === "success" ? "text-emerald-300" : "text-amber-300"
          }`}
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-1 min-h-11 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Création en cours…" : "Créer mon compte"}
      </button>
    </form>
  );
}
