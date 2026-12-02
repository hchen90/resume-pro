const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export type McpAuthEnv = {
  MCP_TOKEN?: string;
};

export function authorizeMcpRequest(
  request: Request,
  env: McpAuthEnv = { MCP_TOKEN: process.env.MCP_TOKEN },
): Response | null {
  const token = env.MCP_TOKEN?.trim() ?? "";
  if (token) {
    if (request.headers.get("authorization") !== `Bearer ${token}`) {
      return unauthorized();
    }
    return null;
  }

  if (!isLoopbackRequest(request)) {
    return unauthorized();
  }
  return null;
}

export function isLoopbackRequest(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const client = forwarded.split(",")[0]?.trim().replace(/^::ffff:/, "") ?? "";
    return client === "127.0.0.1" || client === "::1";
  }

  const host = request.headers.get("host")?.replace(/:\d+$/, "").toLowerCase() ?? "";
  return LOOPBACK_HOSTS.has(host);
}

function unauthorized(): Response {
  return new Response("Unauthorized", {
    status: 401,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
