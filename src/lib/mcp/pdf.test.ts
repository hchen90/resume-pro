import { describe, expect, it } from "vitest";

import { findChrome, resumePrintUrl } from "./pdf";

describe("resume pdf export", () => {
  it("builds the download page url for the selected style", () => {
    expect(
      resumePrintUrl({
        id: "resume 1",
        templateId: "elegant",
        fontPreset: "serif",
        origin: "http://127.0.0.1:3000",
      }),
    ).toBe(
      "http://127.0.0.1:3000/resumes/resume%201/download?template=elegant&font=serif",
    );
  });

  it("returns the first chrome binary that exists", () => {
    expect(
      findChrome(
        ["/missing/chrome", "/opt/chrome"],
        (path) => path === "/opt/chrome",
      ),
    ).toBe("/opt/chrome");
  });
});
