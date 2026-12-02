import { spawn } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type ResumePdfRequest = {
  id: string;
  templateId: string;
  fontPreset: string;
  origin: string;
};

export type ResumePdfFile = {
  filename: string;
  path: string;
  bytes: Uint8Array;
};

const chromeCandidates = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter((path): path is string => Boolean(path));

export function resumePrintUrl(input: ResumePdfRequest): string {
  const url = new URL(
    `/resumes/${encodeURIComponent(input.id)}/download`,
    input.origin,
  );
  url.searchParams.set("template", input.templateId);
  url.searchParams.set("font", input.fontPreset);
  return url.toString();
}

export function findChrome(
  paths = chromeCandidates,
  exists: (path: string) => boolean = existsSync,
): string | null {
  return paths.find((path) => exists(path)) ?? null;
}

function pdfFilename(id: string, templateId: string): string {
  const safe = `${id}-${templateId}`.replace(/[^a-zA-Z0-9._-]+/g, "-");
  return `${safe}.pdf`;
}

export async function renderResumePdf(
  input: ResumePdfRequest,
): Promise<ResumePdfFile> {
  const chrome = findChrome();
  if (!chrome) {
    throw new Error(
      "Chrome was not found. Set CHROME_PATH to a Chrome or Chromium binary to export PDF.",
    );
  }

  const directory = await mkdtemp(join(tmpdir(), "resume-pro-pdf-"));
  const filename = pdfFilename(input.id, input.templateId);
  const path = join(directory, filename);
  const url = resumePrintUrl(input);

  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-pdf-header-footer",
        "--virtual-time-budget=10000",
        `--print-to-pdf=${path}`,
        url,
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let stderr = "";
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("PDF export timed out"));
    }, 30_000);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && existsSync(path)) {
        resolve();
        return;
      }
      reject(
        new Error(
          `PDF export failed (${code ?? "unknown"}). ${stderr.trim()}`.trim(),
        ),
      );
    });
  });

  const bytes = await readFile(path);
  return { filename, path, bytes };
}
