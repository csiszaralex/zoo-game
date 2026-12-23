/** Runs `read` on a throwaway WebGL 2 context (three.js needs version 2), or gives null when there is none. */
function withWebgl2<T>(read: (gl: WebGL2RenderingContext) => T): T | null {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return null;
  const result = read(gl);
  // Browsers allow only a few live contexts, so this one is given back at once.
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return result;
}

/** Whether the browser can draw the game. */
export const hasWebgl2 = (): boolean => withWebgl2(() => true) ?? false;

/** The graphics card's name as the browser gives it, or null without WebGL 2. */
export const graphicsCard = (): string | null =>
  withWebgl2((gl) => {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  });
