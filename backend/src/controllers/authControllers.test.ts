import cookieParser from "cookie-parser";
import express from "express";
import type { Server } from "node:http";
import bcryptjs from "bcryptjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RefreshToken } from "../models/refreshTokenModel.js";
import { refreshAccessToken } from "./authControllers.js";

vi.mock("../models/refreshTokenModel.js", () => ({
  RefreshToken: {
    find: vi.fn(),
    updateMany: vi.fn(),
    findOneAndUpdate: vi.fn(),
    create: vi.fn(),
  },
}));

let server: Server | undefined;

const startTestServer = async (): Promise<string> => {
  const app = express();

  app.use(cookieParser());
  app.post("/auth/refresh", refreshAccessToken);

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

const mockRefreshFamily = (document: {
  userId: string;
  tokenHash: string;
  replacedByTokenHash: string | null;
  revokedAt: Date | null;
}) => {
  const sort = vi.fn().mockResolvedValue([document]);
  const findSpy = vi.spyOn(RefreshToken, "find");

  findSpy.mockReturnValueOnce({ sort } as never);

  return { findSpy, sort };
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

describe("refreshAccessToken", () => {
  it("revokes the active family when a replaced refresh token is reused", async () => {
    const refreshToken = "previous-refresh-token";
    const tokenFamily = "test-token-family";
    const tokenHash = await bcryptjs.hash(refreshToken, 4);
    const document = {
      userId: "test-user-id",
      tokenHash,
      replacedByTokenHash: "replacement-token-hash",
      revokedAt: new Date(),
    };

    const { findSpy, sort } = mockRefreshFamily(document);
    const updateManySpy = vi.spyOn(RefreshToken, "updateMany");

    const baseUrl = await startTestServer();
    const response = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        cookie: `refreshToken=${refreshToken}; tokenFamily=${tokenFamily}`,
      },
    });
    const body = await response.json() as {
      success: boolean;
      message: string;
    };

    expect(response.status).toBe(401);
    expect(body.success).toBe(false);
    expect(body.message).toBe(
      "Security violation detected. All sessions terminated."
    );

    expect(findSpy).toHaveBeenCalledWith({
      tokenFamily,
      expiresAt: { $gt: expect.any(Date) },
    });
    expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(updateManySpy).toHaveBeenCalledWith(
      { tokenFamily, revokedAt: null },
      { revokedAt: expect.any(Date) }
    );
    expect(RefreshToken.findOneAndUpdate).not.toHaveBeenCalled();
    expect(RefreshToken.create).not.toHaveBeenCalled();
  });

  it("does not revoke the family when the presented token does not match", async () => {
    const tokenFamily = "test-token-family";
    const tokenHash = await bcryptjs.hash("different-refresh-token", 4);
    const document = {
      userId: "test-user-id",
      tokenHash,
      replacedByTokenHash: null,
      revokedAt: null,
    };

    mockRefreshFamily(document);
    const updateManySpy = vi.spyOn(RefreshToken, "updateMany");

    const baseUrl = await startTestServer();
    const response = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        cookie: `refreshToken=not-the-valid-token; tokenFamily=${tokenFamily}`,
      },
    });
    const body = await response.json() as {
      success: boolean;
      message: string;
    };

    expect(response.status).toBe(401);
    expect(body.success).toBe(false);
    expect(body.message).toBe("Invalid refresh token");
    expect(updateManySpy).not.toHaveBeenCalled();
  });
});