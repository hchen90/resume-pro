import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { getResume, listResumes, saveResume } from "@/lib/db/resume-repository";

import { authorizeMcpRequest } from "./auth";
import { createResumeMcpServer } from "./tools";

type Session = {
  transport: WebStandardStreamableHTTPServerTransport;
  server: McpServer;
};

const sessions = new Map<string, Session>();

const resumeDeps = { listResumes, getResume, saveResume };

export async function handleMcpRequest(request: Request): Promise<Response> {
  const denied = authorizeMcpRequest(request);
  if (denied) {
    return denied;
  }

  const sessionId = request.headers.get("mcp-session-id");
  if (sessionId) {
    const existing = sessions.get(sessionId);
    if (!existing) {
      return new Response("Session not found", { status: 404 });
    }
    return existing.transport.handleRequest(request);
  }

  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  let server!: McpServer;
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: () => crypto.randomUUID(),
    onsessioninitialized: (id) => {
      sessions.set(id, { transport, server });
    },
    onsessionclosed: (id) => {
      sessions.delete(id);
    },
  });
  transport.onclose = () => {
    if (transport.sessionId) {
      sessions.delete(transport.sessionId);
    }
  };
  server = createResumeMcpServer(resumeDeps);
  await server.connect(transport);
  return transport.handleRequest(request);
}
