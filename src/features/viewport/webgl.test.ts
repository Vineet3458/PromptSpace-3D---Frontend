import { afterEach, describe, expect, it, vi } from "vitest";
import { detectWebGLSupport } from "./webgl";

describe("detectWebGLSupport", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses a fresh canvas per context attempt and falls back cleanly from webgl2 to webgl", () => {
    const loseContext = vi.fn();
    const createdCanvases: Array<{ getContext: ReturnType<typeof vi.fn> }> = [];

    vi.stubGlobal("window", {});
    vi.stubGlobal("document", {
      createElement: () => {
        const canvas = {
          getContext: vi.fn((kind: string) => {
            if (kind === "webgl") {
              return { getExtension: () => ({ loseContext }) };
            }
            return null;
          })
        };
        createdCanvases.push(canvas);
        return canvas;
      }
    });

    const result = detectWebGLSupport();
    expect(result).toEqual({ supported: true, contextType: "webgl" });
    expect(createdCanvases).toHaveLength(2);
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it("returns actionable guidance when all WebGL contexts return null", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", {
      createElement: () => ({ getContext: () => null })
    });

    const result = detectWebGLSupport();
    expect(result.supported).toBe(false);
    expect(result.reason).toContain("chrome://settings/system");
  });
});
