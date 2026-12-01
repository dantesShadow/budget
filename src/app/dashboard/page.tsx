
import { Suspense } from "react";
import { auth } from "@/app/api/auth/[...nextauth]/auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import LayoutDashboard from "@/components/layout-dashboard";

export default function DashboardPage() {
  return (
    <div className="flex-1 bg-slate-950 pb-12 font-sans text-slate-100">
      <Suspense fallback={null}>
        <AuthenticatedDashboard />
      </Suspense>
    </div>
  );
}

async function AuthenticatedDashboard() {
  await connection();
  const session = await auth();

  if (!session?.user) {
    redirect("/");
  }

  return (
    <main className="mx-auto mt-6 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
      <LayoutDashboard />
    </main>
  );
}