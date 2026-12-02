import { describe, expect, it } from "vitest";

import { authorizeMcpRequest } from "./auth";

function request(url: string, headers: Record<string, string> = {}) {
  return new Request(url, { headers });
}

describe("authorizeMcpRequest", () => {
  it("rejects a non-loopback client when MCP_TOKEN is unset", () => {
    const response = authorizeMcpRequest(
      request("http://example.com/api/mcp", { host: "example.com" }),
      {},
    );

    expect(response?.status).toBe(401);
  });

  it("allows loopback when MCP_TOKEN is unset", () => {
    const response = authorizeMcpRequest(
      request("http://127.0.0.1:3000/api/mcp", { host: "127.0.0.1:3000" }),
      {},
    );

    expect(response).toBeNull();
  });

  it("requires the bearer token when MCP_TOKEN is set", () => {
    const missing = authorizeMcpRequest(
      request("http://127.0.0.1:3000/api/mcp", { host: "127.0.0.1:3000" }),
      { MCP_TOKEN: "secret" },
    );
    const wrong = authorizeMcpRequest(
      request("http://127.0.0.1:3000/api/mcp", {
        host: "127.0.0.1:3000",
        authorization: "Bearer other",
      }),
      { MCP_TOKEN: "secret" },
    );
    const ok = authorizeMcpRequest(
      request("http://127.0.0.1:3000/api/mcp", {
        host: "127.0.0.1:3000",
        authorization: "Bearer secret",
      }),
      { MCP_TOKEN: "secret" },
    );

    expect(missing?.status).toBe(401);
    expect(wrong?.status).toBe(401);
    expect(ok).toBeNull();
  });
});
