"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { handleSignOut } from "@/app/api/auth/[...nextauth]/actions";

export default function UserMenu({ label }: { label: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    function closeOnOutsideClick(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        id="app-user-menu-trigger"
        type="button"
        aria-expanded={isOpen}
        aria-controls="app-user-menu"
        onClick={() => setIsOpen((open) => !open)}
        className="inline-flex min-h-10 max-w-56 items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
      >
        <UserRound aria-hidden="true" size={16} />
        <span className="truncate">{label}</span>
        <ChevronDown
          aria-hidden="true"
          size={15}
          className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id="app-user-menu"
        aria-labelledby="app-user-menu-trigger"
        hidden={!isOpen}
        className="absolute right-0 top-full z-[60] mt-2 w-48 rounded-md border border-slate-700 bg-slate-900 p-1 shadow-xl"
      >
        <form action={handleSignOut}>
          <button
            type="submit"
            className="flex min-h-10 w-full items-center gap-2 rounded px-3 text-left text-sm font-medium text-slate-200 transition-colors hover:bg-emerald-950/50 hover:text-emerald-200 active:bg-emerald-900/70 active:text-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-400"
          >
            <LogOut aria-hidden="true" size={16} />
            <span>Se déconnecter</span>
          </button>
        </form>
      </div>
    </div>
  );
}