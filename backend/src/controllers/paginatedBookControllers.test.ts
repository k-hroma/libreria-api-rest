import express from "express";
import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Book } from "../models/bookModel.js";
import { getPaginatedBooks } from "./paginatedBookControllers.js";

vi.mock("../models/bookModel.js", () => ({
  Book: {
    find: vi.fn(),
    countDocuments: vi.fn(),
  },
}));

const createFindQuery = (books: unknown[]) => {
  const query = {
    sort: vi.fn(),
    skip: vi.fn(),
    limit: vi.fn(),
    lean: vi.fn(),
  };

  query.sort.mockReturnValue(query);
  query.skip.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  query.lean.mockResolvedValue(books);

  return query;
};

let server: Server | undefined;

const startTestServer = async (): Promise<string> => {
  const app = express();
  app.get("/books/page", getPaginatedBooks);

  const testServer = app.listen(0, "127.0.0.1");
  server = testServer;

  await new Promise<void>((resolve, reject) => {
    testServer.once("listening", resolve);
    testServer.once("error", reject);
  });

  const address = testServer.address();

  if (!address || typeof address === "string") {
    throw new Error("Could not determine the test server address");
  }

  return `http://127.0.0.1:${address.port}`;
};

afterEach(async () => {
  vi.clearAllMocks();
  vi.restoreAllMocks();

  const currentServer = server;
  server = undefined;

  if (!currentServer) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    currentServer.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
});

describe("getPaginatedBooks", () => {
  it("applies page, limit, and filters to the database queries", async () => {
    const books = [{ _id: "book-1", title: "Test book" }];
    const query = createFindQuery(books);
    const findSpy = vi.spyOn(Book, "find").mockReturnValueOnce(query as never);
    const countSpy = vi
      .spyOn(Book, "countDocuments")
      .mockResolvedValueOnce(101 as never);

    const baseUrl = await startTestServer();
    const response = await fetch(
      `${baseUrl}/books/page?page=2&limit=50&fanzine=true`
    );
    const body = await response.json() as {
      success: boolean;
      data: typeof books;
      meta: {
        page: number;
        limit: number;
        totalItems: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPreviousPage: boolean;
      };
    };

    expect(response.status).toBe(200);
    expect(body.data).toEqual(books);
    expect(body.meta).toEqual({
      page: 2,
      limit: 50,
      totalItems: 101,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
    expect(findSpy).toHaveBeenCalledWith({ fanzine: true });
    expect(countSpy).toHaveBeenCalledWith({ fanzine: true });
    expect(query.skip).toHaveBeenCalledWith(50);
    expect(query.limit).toHaveBeenCalledWith(50);
  });

  it("uses page 1 and a default limit of 24", async () => {
    const query = createFindQuery([]);
    vi.spyOn(Book, "find").mockReturnValueOnce(query as never);
    vi.spyOn(Book, "countDocuments").mockResolvedValueOnce(0 as never);

    const baseUrl = await startTestServer();
    const response = await fetch(`${baseUrl}/books/page`);
    const body = await response.json() as {
      meta: {
        page: number;
        limit: number;
        totalPages: number;
      };
    };

    expect(response.status).toBe(200);
    expect(body.meta).toMatchObject({
      page: 1,
      limit: 24,
      totalPages: 0,
    });
    expect(query.skip).toHaveBeenCalledWith(0);
    expect(query.limit).toHaveBeenCalledWith(24);
  });

  it.each(["0", "invalid"])(
    "rejects invalid page value %s without querying the database",
    async (page) => {
      const findSpy = vi.spyOn(Book, "find");
      const countSpy = vi.spyOn(Book, "countDocuments");

      const baseUrl = await startTestServer();
      const response = await fetch(
        `${baseUrl}/books/page?page=${encodeURIComponent(page)}`
      );

      expect(response.status).toBe(400);
      expect(findSpy).not.toHaveBeenCalled();
      expect(countSpy).not.toHaveBeenCalled();
    }
  );

  it("rejects limits greater than 100", async () => {
    const findSpy = vi.spyOn(Book, "find");
    const countSpy = vi.spyOn(Book, "countDocuments");

    const baseUrl = await startTestServer();
    const response = await fetch(`${baseUrl}/books/page?limit=101`);

    expect(response.status).toBe(400);
    expect(findSpy).not.toHaveBeenCalled();
    expect(countSpy).not.toHaveBeenCalled();
  });
});