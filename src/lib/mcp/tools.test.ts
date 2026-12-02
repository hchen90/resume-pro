import { describe, expect, it } from "vitest";

import type { Resume, ResumeWithNodes } from "@/lib/resume/types";

import {
  getResumeTool,
  listResumesTool,
  saveResumeTool,
  type ResumeMcpDeps,
} from "./tools";

const resume: ResumeWithNodes = {
  id: "resume-1",
  title: "Ada",
  templateId: "classic",
  fontPreset: "sans",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  nodes: [
    {
      id: "node-1",
      resumeId: "resume-1",
      type: "profile",
      title: "Profile",
      content: { name: "Ada" },
      sortOrder: 0,
      enabled: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    },
  ],
};

function deps(overrides: Partial<ResumeMcpDeps> = {}): ResumeMcpDeps {
  return {
    listResumes: async () => [resume],
    getResume: async () => resume,
    saveResume: async () => resume,
    ...overrides,
  };
}

function message(result: { content: Array<{ text: string }> }) {
  return result.content[0]?.text ?? "";
}

describe("resume mcp tools", () => {
  it("lists id, title, and updated time", async () => {
    const result = await listResumesTool(deps());
    expect(JSON.parse(message(result))).toEqual([
      {
        id: "resume-1",
        title: "Ada",
        updatedAt: "2026-01-02T00:00:00.000Z",
      },
    ]);
  });

  it("returns the resume with its nodes", async () => {
    const result = await getResumeTool(deps(), { id: "resume-1" });
    const body = JSON.parse(message(result)) as Resume & { nodes: unknown[] };
    expect(body.title).toBe("Ada");
    expect(body.templateId).toBe("classic");
    expect(body.nodes).toHaveLength(1);
  });

  it("reports a missing resume", async () => {
    const result = await getResumeTool(
      deps({ getResume: async () => null }),
      { id: "missing" },
    );
    expect(result.isError).toBe(true);
    expect(message(result)).toContain("Resume not found: missing");
  });

  it("names the invalid field and does not save", async () => {
    let saved = false;
    const result = await saveResumeTool(
      deps({
        saveResume: async () => {
          saved = true;
          return resume;
        },
      }),
      { id: "resume-1", title: "", templateId: "classic", fontPreset: "sans", nodes: [] },
    );
    expect(saved).toBe(false);
    expect(result.isError).toBe(true);
    expect(message(result)).toContain("title:");
  });

  it("saves a valid resume", async () => {
    const result = await saveResumeTool(deps(), {
      id: resume.id,
      title: resume.title,
      templateId: resume.templateId,
      fontPreset: resume.fontPreset,
      nodes: resume.nodes.map(({ resumeId: _resumeId, createdAt: _createdAt, updatedAt: _updatedAt, ...node }) => node),
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(message(result)).id).toBe("resume-1");
  });

  it("includes the current update time on a version conflict", async () => {
    const result = await saveResumeTool(
      deps({
        saveResume: async () => {
          const error = new Error("conflict");
          error.name = "ResumeVersionConflictError";
          throw error;
        },
      }),
      {
        id: resume.id,
        title: resume.title,
        templateId: resume.templateId,
        fontPreset: resume.fontPreset,
        expectedUpdatedAt: "2026-01-01T00:00:00.000Z",
        nodes: resume.nodes.map(({ resumeId: _resumeId, createdAt: _createdAt, updatedAt: _updatedAt, ...node }) => node),
      },
    );
    expect(result.isError).toBe(true);
    expect(message(result)).toContain("currentUpdatedAt: 2026-01-02T00:00:00.000Z");
  });
});
