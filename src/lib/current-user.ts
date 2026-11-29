import { auth } from "@/app/api/auth/[...nextauth]/auth";

export async function getCurrentUserId(): Promise<string | null> {
  const session = await auth();
  const userId = session?.user?.id;

  return typeof userId === "string" && userId.length > 0 ? userId : null;
}
