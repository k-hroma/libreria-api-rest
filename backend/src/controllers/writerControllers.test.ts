import express from "express";
import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Writer } from "../models/writerModel.js";
import { searchWriter } from "./writerControllers.js";

vi.mock("../models/writerModel.js", () => ({
  Writer: {
    find: vi.fn(),
  },
}));

const SEARCH_TIMEOUT_MS = 5000;

const createQuery = (result: unknown, error?: { code: number }) => {
  const query = {
    maxTimeMS: vi.fn(),
    sort: vi.fn(),
    limit: vi.fn(),
    lean: vi.fn(),
  };

  query.maxTimeMS.mockReturnValue(query);
  query.sort.mockReturnValue(query);
  query.limit.mockReturnValue(query);

  if (error) {
    query.lean.mockRejectedValue(error);
  } else {
    query.lean.mockResolvedValue(result);
  }

  return query;
};

let server: Server | undefined;

const startTestServer = async (): Promise<string> => {
  const app = express();
  app.get("/writers/search", searchWriter);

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

describe("searchWriter", () => {
  it("applies the timeout and returns full-text results", async () => {
    const writers = [{ firstName: "Rosa", lastName: "Luna" }];
    const query = createQuery(writers);

    vi.spyOn(Writer, "find").mockReturnValueOnce(query as never);

    const baseUrl = await startTestServer();
    const response = await fetch(
      `${baseUrl}/writers/search?term=Rosa`
    );
    const body = await response.json() as {
      success: boolean;
      data: typeof writers;
    };

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data).toEqual(writers);
    expect(query.maxTimeMS).toHaveBeenCalledWith(SEARCH_TIMEOUT_MS);
    expect(query.limit).toHaveBeenCalledWith(20);
  });

  it("uses the timed fallback when full-text search has no results", async () => {
    const fullTextQuery = createQuery([]);
    const fallbackWriters = [{ firstName: "Rosa", lastName: "Luna" }];
    const fallbackQuery = createQuery(fallbackWriters);

    vi.spyOn(Writer, "find")
      .mockReturnValueOnce(fullTextQuery as never)
      .mockReturnValueOnce(fallbackQuery as never);

    const baseUrl = await startTestServer();
    const response = await fetch(
      `${baseUrl}/writers/search?term=Rosa`
    );
    const body = await response.json() as {
      success: boolean;
      data: typeof fallbackWriters;
    };

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data).toEqual(fallbackWriters);
    expect(fullTextQuery.maxTimeMS).toHaveBeenCalledWith(SEARCH_TIMEOUT_MS);
    expect(fallbackQuery.maxTimeMS).toHaveBeenCalledWith(SEARCH_TIMEOUT_MS);
    expect(fallbackQuery.limit).toHaveBeenCalledWith(20);
  });

  it("returns 503 when full-text search times out", async () => {
    const query = createQuery(undefined, { code: 50 });

    vi.spyOn(Writer, "find").mockReturnValueOnce(query as never);

    const baseUrl = await startTestServer();
    const response = await fetch(
      `${baseUrl}/writers/search?term=Rosa`
    );
    const body = await response.json() as {
      success: boolean;
      message: string;
    };

    expect(response.status).toBe(503);
    expect(body.success).toBe(false);
    expect(body.message).toBe(
      "Search operation timed out. Please try again."
    );
  });

  it("returns 503 when the fallback search times out", async () => {
    const fullTextQuery = createQuery([]);
    const fallbackQuery = createQuery(undefined, { code: 50 });

    vi.spyOn(Writer, "find")
      .mockReturnValueOnce(fullTextQuery as never)
      .mockReturnValueOnce(fallbackQuery as never);

    const baseUrl = await startTestServer();
    const response = await fetch(
      `${baseUrl}/writers/search?term=Rosa`
    );
    const body = await response.json() as {
      success: boolean;
      message: string;
    };

    expect(response.status).toBe(503);
    expect(body.success).toBe(false);
    expect(body.message).toBe(
      "Search operation timed out. Please try again."
    );
  });

  it("rejects an empty search term without querying MongoDB", async () => {
    const findSpy = vi.spyOn(Writer, "find");

    const baseUrl = await startTestServer();
    const response = await fetch(
      `${baseUrl}/writers/search?term=`
    );
    const body = await response.json() as {
      success: boolean;
      message: string;
    };

    expect(response.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.message).toBe("Invalid search query");
    expect(findSpy).not.toHaveBeenCalled();
  });
});