import type { Session } from "next-auth";
import UserMenu from "@/components/user-menu";

export default function AppHeader({
  session,
}: {
  session: Session | null;
}) {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950 text-slate-100">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <span className="text-base font-bold text-slate-100">Pécuniam</span>
        {session?.user && (
          <UserMenu
            label={session.user.email || session.user.name || "Compte"}
          />
        )}
      </div>
    </header>
  );
}