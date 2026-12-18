import { describe, expect, it } from "vitest";
import { decryptMessages } from "./messageCrypto";

describe("decryptMessages", () => {
  it("treats a missing history list as empty", async () => {
    await expect(decryptMessages("chat-1", null)).resolves.toEqual([]);
    await expect(decryptMessages("chat-1", undefined)).resolves.toEqual([]);
  });
});
