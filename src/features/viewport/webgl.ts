export interface WebGLSupportResult {
  supported: boolean;
  reason?: string;
}

/**
 * Checks whether the current browser can create a WebGL2 or WebGL1 context.
 * Explicitly releases the probe context so GPU resources are not leaked.
 */
export function detectWebGLSupport(): WebGLSupportResult {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { supported: false, reason: "Browser environment is unavailable." };
  }

  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ??
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false });

    if (!gl) {
      return {
        supported: false,
        reason: "WebGL context creation returned null. Hardware acceleration may be disabled."
      };
    }

    const loseExt = gl.getExtension("WEBGL_lose_context");
    loseExt?.loseContext();

    return { supported: true };
  } catch (error) {
    return {
      supported: false,
      reason: error instanceof Error ? error.message : "Unable to initialize WebGL."
    };
  }
}
