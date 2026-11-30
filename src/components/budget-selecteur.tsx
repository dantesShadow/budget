"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Calendar, ChevronDown, Copy, Plus, Trash2 } from "lucide-react";
import type { Budget } from "@/models/budget";
import NewBudgetModal from "@/components/NewBudgetModal";

interface BudgetSelecteurProps {
  onBudgetChange?: (budget: Budget | null) => void;
  beforeDelete?: () => Promise<void>;
}

function isBudgetList(value: unknown): value is Budget[] {
  return (
    Array.isArray(value) &&
    value.every(
      (budget) =>
        typeof budget === "object" &&
        budget !== null &&
        "id" in budget &&
        typeof budget.id === "string" &&
        "periodName" in budget &&
        typeof budget.periodName === "string"
    )
  );
}

export default function BudgetSelecteur({
  onBudgetChange,
  beforeDelete,
}: BudgetSelecteurProps) {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [selectedBudgetId, setSelectedBudgetId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDeleteBudget, setPendingDeleteBudget] = useState<Budget | null>(
    null
  );
  const [confirmationName, setConfirmationName] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const confirmationInputRef = useRef<HTMLInputElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const wasDialogOpen = useRef(false);
  const selectedBudget = budgets.find(
    (budget) => budget.id === selectedBudgetId
  );

  useEffect(() => {
    if (pendingDeleteBudget) {
      wasDialogOpen.current = true;
      confirmationInputRef.current?.focus();
      return;
    }

    if (wasDialogOpen.current) {
      wasDialogOpen.current = false;
      (deleteButtonRef.current ?? selectRef.current)?.focus();
    }
  }, [pendingDeleteBudget]);

  useEffect(() => {
    let isCurrent = true;

    async function loadBudgets() {
      try {
        const response = await fetch("/api/budgets");
        if (!response.ok) {
          throw new Error(
            `Le chargement des budgets a échoué (${response.status}).`
          );
        }

        const data: unknown = await response.json();
        if (!isBudgetList(data)) {
          throw new Error("La réponse de l’API des budgets est invalide.");
        }

        if (isCurrent) {
          const firstBudget = data[0] ?? null;
          setBudgets(data);
          setSelectedBudgetId(firstBudget?.id ?? "");
          onBudgetChange?.(firstBudget);
        }
      } catch (error) {
        if (isCurrent) {
          setError(
            error instanceof Error
              ? error.message
              : "Une erreur est survenue lors du chargement des budgets."
          );
        }
      } finally {
        if (isCurrent) {
          setIsLoading(false);
        }
      }
    }

    void loadBudgets();

    return () => {
      isCurrent = false;
    };
  }, [onBudgetChange]);

  async function handleBudgetChange(budgetId: string) {
    if (budgetId === selectedBudgetId) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/budgets");
      if (!response.ok) {
        throw new Error(
          `Le chargement des budgets a échoué (${response.status}).`
        );
      }

      const data: unknown = await response.json();
      if (!isBudgetList(data)) {
        throw new Error("La réponse de l’API des budgets est invalide.");
      }

      const nextBudget = data.find((budget) => budget.id === budgetId);
      if (!nextBudget) {
        throw new Error("Le budget sélectionné est introuvable.");
      }

      setBudgets(data);
      setSelectedBudgetId(budgetId);
      onBudgetChange?.(nextBudget);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors du chargement des budgets."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleBudgetCreated(budget: Budget) {
    setBudgets((currentBudgets) => [...currentBudgets, budget]);
    setSelectedBudgetId(budget.id);
    onBudgetChange?.(budget);
    setIsModalOpen(false);
  }

  function openDeleteDialog() {
    if (!selectedBudget) return;

    setConfirmationName("");
    setDeleteError(null);
    setCopyStatus(null);
    setPendingDeleteBudget(selectedBudget);
  }

  function closeDeleteDialog() {
    if (isDeleting) return;

    setPendingDeleteBudget(null);
    setConfirmationName("");
    setDeleteError(null);
    setCopyStatus(null);
  }

  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeDeleteDialog();
      return;
    }

    if (event.key !== "Tab") return;

    const focusableElements =
      dialogRef.current?.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input:not(:disabled)"
      );
    if (!focusableElements?.length) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  }

  async function copyBudgetName() {
    if (!pendingDeleteBudget) return;

    try {
      await navigator.clipboard.writeText(pendingDeleteBudget.periodName);
      setCopyStatus("Nom copié. Collez-le dans le champ pour continuer.");
    } catch {
      setCopyStatus(
        "Copie indisponible. Vous pouvez saisir le nom manuellement."
      );
    }
  }

  async function confirmBudgetDeletion() {
    if (
      !pendingDeleteBudget ||
      confirmationName.trim() !== pendingDeleteBudget.periodName ||
      isDeleting
    ) {
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await beforeDelete?.();

      const response = await fetch(
        `/api/budgets/${pendingDeleteBudget.id}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        throw new Error(
          `La suppression du budget a échoué (${response.status}).`
        );
      }

      const remainingBudgets = budgets.filter(
        (budget) => budget.id !== pendingDeleteBudget.id
      );
      const nextBudget = remainingBudgets[0] ?? null;
      setBudgets(remainingBudgets);
      setSelectedBudgetId(nextBudget?.id ?? "");
      onBudgetChange?.(nextBudget);
      setPendingDeleteBudget(null);
      setConfirmationName("");
      setCopyStatus(null);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de la suppression du budget."
      );
    } finally {
      setIsDeleting(false);
    }
  }

  const canConfirmDelete =
    pendingDeleteBudget !== null &&
    confirmationName.trim() === pendingDeleteBudget.periodName;

  return (
    <>
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-4 md:flex-row md:items-center">
        <div className="flex w-full flex-col items-center gap-3 md:flex-row">
          <div className="flex w-full min-w-0 items-center gap-3 md:flex-1">
            <div className="shrink-0 rounded-xl bg-emerald-500/10 p-2 text-emerald-400">
              <Calendar className="h-5 w-5" />
            </div>
            <div className="relative min-w-0 flex-1">
              <select
                ref={selectRef}
                aria-label="Budget sélectionné"
                value={selectedBudgetId}
                onChange={(event) => handleBudgetChange(event.target.value)}
                disabled={isLoading || isDeleting || budgets.length === 0}
                className="w-full cursor-pointer appearance-none rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 pr-20 text-sm font-semibold text-slate-200 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {budgets.length === 0 && (
                  <option value="">
                    {isLoading
                      ? "Chargement des budgets..."
                      : "Aucun budget disponible"}
                  </option>
                )}
                {budgets.map((budget) => (
                  <option key={budget.id} value={budget.id}>
                    {budget.periodName}
                  </option>
                ))}
              </select>
              {selectedBudget && (
                <button
                  ref={deleteButtonRef}
                  type="button"
                  aria-label={`Supprimer le budget ${selectedBudget.periodName}`}
                  title="Supprimer ce budget"
                  onClick={openDeleteDialog}
                  disabled={isLoading || isDeleting}
                  className="absolute right-8 top-1/2 z-10 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 transition hover:bg-red-950/60 hover:text-red-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            disabled={isDeleting}
            className="flex w-full items-center justify-center space-x-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-emerald-900/30 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60 md:ml-auto md:w-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Nouvelle Période</span>
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}
      </div>
      <NewBudgetModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreate={handleBudgetCreated}
      />

      {pendingDeleteBudget && (
        <div
          className="fixed inset-0 z-50 grid overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm sm:place-items-center"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeDeleteDialog();
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-budget-title"
            aria-describedby="delete-budget-description"
            onKeyDown={handleDialogKeyDown}
            className="my-auto w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
          >
            <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-red-900 bg-red-950/60 text-xl font-bold text-red-400">
              !
            </div>
            <h2
              id="delete-budget-title"
              className="mb-2 text-xl font-bold tracking-tight text-slate-50"
            >
              Supprimer ce budget ?
            </h2>
            <p
              id="delete-budget-description"
              className="text-sm leading-relaxed text-slate-400"
            >
              Pour confirmer la suppression, saisissez le nom du budget
              ci-dessous.
            </p>

            <div className="my-4 flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950/60 px-3.5 py-3">
              <span className="min-w-0 break-words text-sm font-bold text-slate-100">
                {pendingDeleteBudget.periodName}
              </span>
              <button
                type="button"
                onClick={copyBudgetName}
                disabled={isDeleting}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copier le nom
              </button>
            </div>

            <label
              htmlFor="delete-budget-name"
              className="mb-1.5 block text-sm font-semibold text-slate-300"
            >
              Nom du budget
            </label>
            <input
              ref={confirmationInputRef}
              id="delete-budget-name"
              type="text"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Saisissez le nom affiché pour confirmer"
              value={confirmationName}
              onChange={(event) => setConfirmationName(event.target.value)}
              disabled={isDeleting}
              className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-60"
            />
            {copyStatus && (
              <p role="status" className="mt-1.5 text-xs text-emerald-300">
                {copyStatus}
              </p>
            )}

            <p className="mt-3 border-l-[3px] border-red-500 bg-red-950/40 px-3 py-2.5 text-sm leading-relaxed text-red-200">
              Cette suppression est définitive et irréversible. Le budget et
              toutes ses données associées seront effacés.
            </p>

            {deleteError && (
              <p role="alert" className="mt-3 text-sm text-red-400">
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <button
                type="button"
                onClick={closeDeleteDialog}
                disabled={isDeleting}
                className="min-h-11 rounded-xl border border-slate-700 bg-slate-800 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmBudgetDeletion}
                disabled={!canConfirmDelete || isDeleting}
                className="min-h-11 rounded-xl border border-red-600 bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-800 disabled:text-slate-500"
              >
                {isDeleting ? "Suppression..." : "Supprimer définitivement"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
