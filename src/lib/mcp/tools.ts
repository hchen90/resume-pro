import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { resolveResumeFontPreset } from "@/lib/resume/fonts";
import { resumeSaveSchema } from "@/lib/resume/validation";
import type { Resume, ResumeSaveInput, ResumeWithNodes } from "@/lib/resume/types";
import { resumeTemplates } from "@/templates/resume/registry";

import type { ResumePdfFile } from "./pdf";

export type ResumePdfExportInput = {
  id: string;
  templateId: string;
  fontPreset: string;
};

export type ResumeMcpDeps = {
  listResumes: () => Promise<Resume[]>;
  getResume: (id: string) => Promise<ResumeWithNodes | null>;
  saveResume: (
    id: string,
    input: ResumeSaveInput,
    options?: { expectedUpdatedAt?: string },
  ) => Promise<ResumeWithNodes>;
  exportPdf: (input: ResumePdfExportInput) => Promise<ResumePdfFile>;
};

const resumeIdSchema = z.object({
  id: z.string().min(1),
});

const saveResumeSchema = resumeSaveSchema.extend({
  id: z.string().min(1),
  expectedUpdatedAt: z.string().min(1).optional(),
});

const exportPdfSchema = z.object({
  id: z.string().min(1),
  templateId: z.string().min(1),
  fontPreset: z.string().min(1).optional(),
});

type ToolText = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};

function text(value: unknown): ToolText {
  return {
    content: [{ type: "text", text: JSON.stringify(value) }],
  };
}

function toolError(message: string): ToolText {
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const field = issue.path.length > 0 ? issue.path.join(".") : "body";
      return `${field}: ${issue.message}`;
    })
    .join("; ");
}

function isVersionConflict(error: unknown): boolean {
  return error instanceof Error && error.name === "ResumeVersionConflictError";
}

export async function listResumesTool(deps: ResumeMcpDeps): Promise<ToolText> {
  const resumes = await deps.listResumes();
  return text(
    resumes.map((resume) => ({
      id: resume.id,
      title: resume.title,
      updatedAt: resume.updatedAt,
    })),
  );
}

export async function getResumeTool(
  deps: ResumeMcpDeps,
  input: unknown,
): Promise<ToolText> {
  const parsed = resumeIdSchema.safeParse(input);
  if (!parsed.success) {
    return toolError(formatZodError(parsed.error));
  }
  const resume = await deps.getResume(parsed.data.id);
  if (!resume) {
    return toolError(`Resume not found: ${parsed.data.id}`);
  }
  return text({
    id: resume.id,
    title: resume.title,
    templateId: resume.templateId,
    fontPreset: resume.fontPreset,
    updatedAt: resume.updatedAt,
    nodes: resume.nodes,
  });
}

export async function saveResumeTool(
  deps: ResumeMcpDeps,
  input: unknown,
): Promise<ToolText> {
  const parsed = saveResumeSchema.safeParse(input);
  if (!parsed.success) {
    return toolError(formatZodError(parsed.error));
  }
  const { id, expectedUpdatedAt, ...payload } = parsed.data;
  try {
    const saved = await deps.saveResume(id, payload, { expectedUpdatedAt });
    return text(saved);
  } catch (error) {
    if (!isVersionConflict(error)) {
      throw error;
    }
    const current = await deps.getResume(id);
    const updatedAt = current?.updatedAt ?? "unknown";
    return toolError(`Resume version conflict. currentUpdatedAt: ${updatedAt}`);
  }
}

export function listResumeTemplatesTool(): ToolText {
  return text(
    resumeTemplates.map((template) => ({
      id: template.id,
      name: template.name,
      description: template.description,
      paper: template.paper,
    })),
  );
}

export async function exportResumePdfTool(
  deps: ResumeMcpDeps,
  input: unknown,
): Promise<ToolText> {
  const parsed = exportPdfSchema.safeParse(input);
  if (!parsed.success) {
    return toolError(formatZodError(parsed.error));
  }
  const template = resumeTemplates.find(
    (item) => item.id === parsed.data.templateId,
  );
  if (!template) {
    const supported = resumeTemplates.map((item) => item.id).join(", ");
    return toolError(
      `Unknown template: ${parsed.data.templateId}. Supported: ${supported}`,
    );
  }
  const resume = await deps.getResume(parsed.data.id);
  if (!resume) {
    return toolError(`Resume not found: ${parsed.data.id}`);
  }
  const fontPreset = resolveResumeFontPreset(
    parsed.data.fontPreset ?? resume.fontPreset,
  );
  try {
    const file = await deps.exportPdf({
      id: resume.id,
      templateId: template.id,
      fontPreset,
    });
    return text({
      id: resume.id,
      title: resume.title,
      templateId: template.id,
      fontPreset,
      filename: file.filename,
      path: file.path,
      pdfBase64: Buffer.from(file.bytes).toString("base64"),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "PDF export failed";
    return toolError(message);
  }
}

export function createResumeMcpServer(deps: ResumeMcpDeps): McpServer {
  const server = new McpServer({
    name: "resume-pro",
    version: "0.1.0",
  });

  server.registerTool(
    "list_resumes",
    {
      description: "List resumes with id, title, and updated time.",
      inputSchema: z.object({}),
    },
    async () => listResumesTool(deps),
  );

  server.registerTool(
    "get_resume",
    {
      description: "Read one resume, including its template and all nodes.",
      inputSchema: resumeIdSchema,
    },
    async (input) => getResumeTool(deps, input),
  );

  server.registerTool(
    "list_resume_templates",
    {
      description:
        "List resume template styles that can be used when exporting a PDF.",
      inputSchema: z.object({}),
    },
    async () => listResumeTemplatesTool(),
  );

  server.registerTool(
    "export_resume_pdf",
    {
      description:
        "Export a resume to PDF in a chosen template style. Call list_resume_templates for valid templateId values. fontPreset is optional and defaults to the resume's saved font.",
      inputSchema: exportPdfSchema,
    },
    async (input) => exportResumePdfTool(deps, input),
  );

  server.registerTool(
    "save_resume",
    {
      description:
        "Save a full resume through the existing validation. Send every node.",
      inputSchema: saveResumeSchema,
    },
    async (input) => saveResumeTool(deps, input),
  );

  return server;
}
