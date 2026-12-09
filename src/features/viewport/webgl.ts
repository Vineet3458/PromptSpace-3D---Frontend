export interface WebGLSupportResult {
  supported: boolean;
  contextType?: "webgl2" | "webgl" | "experimental-webgl";
  reason?: string;
}

const CONTEXT_KINDS: Array<"webgl2" | "webgl" | "experimental-webgl"> = [
  "webgl2",
  "webgl",
  "experimental-webgl"
];

/**
 * Checks whether the current browser can create a WebGL2 or WebGL1 context.
 * Uses a fresh canvas per context attempt (per HTML Canvas spec) and explicitly
 * releases the probe context so GPU resources are not leaked.
 */
export function detectWebGLSupport(): WebGLSupportResult {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { supported: false, reason: "Browser environment is unavailable." };
  }

  try {
    for (const kind of CONTEXT_KINDS) {
      const probeCanvas = document.createElement("canvas");
      const gl = probeCanvas.getContext(kind, {
        failIfMajorPerformanceCaveat: false
      }) as WebGLRenderingContext | WebGL2RenderingContext | null;

      if (gl) {
        const loseExt = gl.getExtension("WEBGL_lose_context");
        loseExt?.loseContext();
        return { supported: true, contextType: kind };
      }
    }

    return {
      supported: false,
      reason:
        "Browser returned null for WebGL2 and WebGL1. In Chrome, open chrome://settings/system, enable 'Use graphics acceleration when available', and click Relaunch."
    };
  } catch (error) {
    return {
      supported: false,
      reason: error instanceof Error ? error.message : "Unable to initialize WebGL."
    };
  }
}
