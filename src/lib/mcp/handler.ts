import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { getResume, listResumes, saveResume } from "@/lib/db/resume-repository";

import { authorizeMcpRequest } from "./auth";
import { renderResumePdf } from "./pdf";
import { createResumeMcpServer } from "./tools";

type Session = {
  transport: WebStandardStreamableHTTPServerTransport;
  server: McpServer;
};

const sessions = new Map<string, Session>();

function resumeDeps(request: Request) {
  const origin = new URL(request.url).origin;
  return {
    listResumes,
    getResume,
    saveResume,
    exportPdf: (input: {
      id: string;
      templateId: string;
      fontPreset: string;
    }) => renderResumePdf({ ...input, origin }),
  };
}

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
  server = createResumeMcpServer(resumeDeps(request));
  await server.connect(transport);
  return transport.handleRequest(request);
}
