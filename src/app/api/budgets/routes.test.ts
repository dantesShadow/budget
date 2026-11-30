import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const collection = {
    find: vi.fn(),
    findOne: vi.fn(),
    insertOne: vi.fn(),
    updateOne: vi.fn(),
    deleteOne: vi.fn(),
  };
  const getCollection = vi.fn(() => collection);
  const database = { connection: { collection: getCollection } };

  return {
    collection,
    connectToDatabase: vi.fn(),
    currentUserId: vi.fn(),
    database,
    getCollection,
  };
});

vi.mock("@/lib/db", () => ({
  connectToDatabase: mocks.connectToDatabase,
}));
vi.mock("@/lib/current-user", () => ({
  getCurrentUserId: mocks.currentUserId,
}));

import { PUT as updateBudget } from "./[id]/route";
import { DELETE as deleteBudget } from "./[id]/route";
import { GET as listBudgets, POST as createBudget } from "./route";

const budgetId = "0123456789abcdef01234567";

function jsonRequest(path: string, body: unknown): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.currentUserId.mockResolvedValue("user-1");
  mocks.connectToDatabase.mockResolvedValue(mocks.database);
  mocks.getCollection.mockReturnValue(mocks.collection);
  mocks.collection.find.mockReturnValue({
    toArray: vi.fn().mockResolvedValue([]),
  });
  mocks.collection.findOne.mockResolvedValue(null);
  mocks.collection.insertOne.mockResolvedValue({
    insertedId: { toString: () => "new-budget" },
  });
  mocks.collection.updateOne.mockResolvedValue({ matchedCount: 0 });
  mocks.collection.deleteOne.mockResolvedValue({ deletedCount: 0 });
});

describe("budget ownership", () => {
  it("requires authentication before listing or creating budgets", async () => {
    mocks.currentUserId.mockResolvedValue(null);

    const listResponse = await listBudgets();
    const createResponse = await createBudget(
      jsonRequest("/api/budgets", { periodName: "Novembre" }),
    );
    const deleteResponse = await deleteBudget(
      new Request(`http://localhost/api/budgets/${budgetId}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: budgetId }) },
    );

    expect(listResponse.status).toBe(401);
    expect(createResponse.status).toBe(401);
    expect(deleteResponse.status).toBe(401);
    expect(mocks.connectToDatabase).not.toHaveBeenCalled();
  });

  it("lists only budgets owned by the active user and omits the owner field", async () => {
    mocks.collection.find.mockReturnValue({
      toArray: vi.fn().mockResolvedValue([
        {
          _id: { toString: () => "budget-1" },
          ownerId: "user-1",
          periodName: "Novembre",
          initialBalance: 100,
          incomes: [],
          expenses: [],
        },
      ]),
    });

    const response = await listBudgets();
    const budgets = await response.json();

    expect(mocks.collection.find).toHaveBeenCalledWith({ ownerId: "user-1" });
    expect(budgets).toEqual([
      {
        id: "budget-1",
        periodName: "Novembre",
        initialBalance: 100,
        incomes: [],
        expenses: [],
      },
    ]);
  });

  it("stores the authenticated owner on newly created budgets", async () => {
    const response = await createBudget(
      jsonRequest("/api/budgets", {
        periodName: "Novembre",
        initialBalance: 100,
      }),
    );

    expect(response.status).toBe(201);
    expect(mocks.collection.insertOne).toHaveBeenCalledWith({
      ownerId: "user-1",
      periodName: "Novembre",
      initialBalance: 100,
      accountBalance: 100,
    });
    expect(await response.json()).not.toHaveProperty("ownerId");
  });

  it("does not let an unauthenticated request update a budget", async () => {
    mocks.currentUserId.mockResolvedValue(null);

    const response = await updateBudget(
      jsonRequest(`/api/budgets/${budgetId}`, { periodName: "Autre" }),
      { params: Promise.resolve({ id: budgetId }) },
    );

    expect(response.status).toBe(401);
    expect(mocks.connectToDatabase).not.toHaveBeenCalled();
  });

  it("hides another user's budget when updating it", async () => {
    mocks.currentUserId.mockResolvedValue("user-2");

    const response = await updateBudget(
      jsonRequest(`/api/budgets/${budgetId}`, { periodName: "Autre" }),
      { params: Promise.resolve({ id: budgetId }) },
    );

    expect(response.status).toBe(404);
    expect(mocks.collection.updateOne).toHaveBeenCalledWith(
      { _id: new ObjectId(budgetId), ownerId: "user-2" },
      { $set: { periodName: "Autre" } },
    );
    expect(mocks.collection.findOne).not.toHaveBeenCalled();
  });

  it("updates and returns a budget only through its owner-scoped query", async () => {
    mocks.collection.updateOne.mockResolvedValue({ matchedCount: 1 });
    mocks.collection.findOne.mockResolvedValue({
      _id: new ObjectId(budgetId),
      ownerId: "user-1",
      periodName: "Décembre",
      initialBalance: 250,
      accountBalance: 250,
      incomes: [],
      expenses: [],
    });

    const response = await updateBudget(
      jsonRequest(`/api/budgets/${budgetId}`, { periodName: "Décembre" }),
      { params: Promise.resolve({ id: budgetId }) },
    );

    expect(response.status).toBe(200);
    expect(mocks.collection.updateOne).toHaveBeenCalledWith(
      { _id: new ObjectId(budgetId), ownerId: "user-1" },
      { $set: { periodName: "Décembre" } },
    );
    expect(mocks.collection.findOne).toHaveBeenCalledWith({
      _id: new ObjectId(budgetId),
      ownerId: "user-1",
    });
    expect(await response.json()).not.toHaveProperty("ownerId");
  });

  it("rejects an invalid budget id without connecting to the database", async () => {
    const response = await deleteBudget(
      new Request("http://localhost/api/budgets/invalid", { method: "DELETE" }),
      { params: Promise.resolve({ id: "invalid" }) },
    );

    expect(response.status).toBe(400);
    expect(mocks.connectToDatabase).not.toHaveBeenCalled();
    expect(mocks.collection.deleteOne).not.toHaveBeenCalled();
  });

  it("deletes only the selected budget owned by the authenticated user", async () => {
    mocks.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });

    const response = await deleteBudget(
      new Request(`http://localhost/api/budgets/${budgetId}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: budgetId }) },
    );

    expect(response.status).toBe(204);
    expect(mocks.collection.deleteOne).toHaveBeenCalledOnce();
    expect(mocks.collection.deleteOne).toHaveBeenCalledWith({
      _id: new ObjectId(budgetId),
      ownerId: "user-1",
    });
  });

  it("returns not found when the budget is absent or belongs to another user", async () => {
    const response = await deleteBudget(
      new Request(`http://localhost/api/budgets/${budgetId}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: budgetId }) },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: "Le budget est introuvable.",
    });
    expect(mocks.collection.deleteOne).toHaveBeenCalledWith({
      _id: new ObjectId(budgetId),
      ownerId: "user-1",
    });
  });
});
