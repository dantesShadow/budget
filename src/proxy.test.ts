import { NextResponse, type NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/auth/[...nextauth]/auth", () => ({
  auth: (handler: (request: unknown) => unknown) => handler,
}));

import proxy from "./proxy";

const runProxy = proxy as unknown as (
  request: NextRequest,
) => Promise<Response | undefined>;

describe("proxy", () => {
  it("redirige vers l’accueil si la requête n’a pas de session", async () => {
    const request = {
      auth: null,
      url: "http://localhost:3000/dashboard",
    } as unknown as NextRequest;

    const response = await runProxy(request);

    expect(response).toBeInstanceOf(NextResponse);
    expect(response?.headers.get("location")).toBe("http://localhost:3000/");
  });

  it("laisse passer une requête avec un usager authentifié", async () => {
    const request = {
      auth: { user: { id: "user-1" } },
      url: "http://localhost:3000/dashboard",
    } as unknown as NextRequest;

    const response = await runProxy(request);

    expect(response).toBeUndefined();
  });
});