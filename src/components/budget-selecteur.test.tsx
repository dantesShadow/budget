import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Budget } from "@/models/budget";
import BudgetSelecteur from "./budget-selecteur";

const budgets: Budget[] = [
  {
    id: "budget-1",
    periodName: "Novembre",
    initialBalance: 100,
    incomes: [],
    expenses: [],
  },
  {
    id: "budget-2",
    periodName: "Octobre",
    initialBalance: 200,
    incomes: [],
    expenses: [],
  },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openDeleteDialog() {
  fireEvent.click(
    screen.getByRole("button", { name: "Supprimer le budget Novembre" })
  );
  return screen.getByRole("dialog", { name: "Supprimer ce budget ?" });
}

describe("BudgetSelecteur — suppression", () => {
  it("exige le nom exact, place le focus dans le champ et permet d'annuler sans requête", async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => budgets,
    });
    vi.stubGlobal("fetch", fetch);
    render(<BudgetSelecteur />);

    await screen.findByRole("option", { name: "Novembre" });
    const dialog = openDeleteDialog();
    const nameInput = screen.getByLabelText("Nom du budget");
    const confirmButton = screen.getByRole("button", {
      name: "Supprimer définitivement",
    });

    expect(document.activeElement).toBe(nameInput);
    expect(dialog.textContent).toContain(
      "définitive et irréversible"
    );
    expect(confirmButton).toHaveProperty("disabled", true);

    fireEvent.change(nameInput, { target: { value: "Nov" } });
    expect(confirmButton).toHaveProperty("disabled", true);

    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("option", { name: "Novembre" })).toBeTruthy();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("supprime le budget confirmé et sélectionne le budget restant", async () => {
    const onBudgetChange = vi.fn();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => budgets })
      .mockResolvedValueOnce({ ok: true, status: 204 });
    vi.stubGlobal("fetch", fetch);
    render(<BudgetSelecteur onBudgetChange={onBudgetChange} />);

    await screen.findByRole("option", { name: "Novembre" });
    openDeleteDialog();
    fireEvent.change(screen.getByLabelText("Nom du budget"), {
      target: { value: "Novembre" },
    });

    const confirmButton = screen.getByRole("button", {
      name: "Supprimer définitivement",
    });
    expect(confirmButton).toHaveProperty("disabled", false);
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith("/api/budgets/budget-1", {
        method: "DELETE",
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByRole("combobox", { name: "Budget sélectionné" })).toHaveProperty(
        "value",
        "budget-2"
      );
    });
    expect(onBudgetChange).toHaveBeenLastCalledWith(budgets[1]);
  });

  it("garde le budget et la boîte de dialogue si la suppression échoue", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => budgets })
      .mockResolvedValueOnce({ ok: false, status: 500 });
    vi.stubGlobal("fetch", fetch);
    render(<BudgetSelecteur />);

    await screen.findByRole("option", { name: "Novembre" });
    openDeleteDialog();
    fireEvent.change(screen.getByLabelText("Nom du budget"), {
      target: { value: "Novembre" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Supprimer définitivement" })
    );

    expect((await screen.findByRole("alert")).textContent).toContain(
      "La suppression du budget a échoué (500)."
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByRole("option", { name: "Novembre" })).toBeTruthy();
  });
});
