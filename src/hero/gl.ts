/**
 * Whether this browser's WebGL is drawn by the CPU (SwiftShader, llvmpipe, Microsoft's basic
 * renderer). The hero keeps its still picture there: the scene would cost seconds of main thread.
 * No three.js here, so HeroArt can ask before loading it.
 */
export function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  let name = String(gl.getParameter(gl.RENDERER) ?? '');
  // Chrome and Safari hide the name behind this extension; Firefox gives it directly (and warns on the extension)
  if (/^webkit webgl$/i.test(name)) {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? '');
  }
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

/** True when WebGL 2 is there and drawn by a GPU. The probe's context is released at once. */
export function canDraw3D(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const software = isSoftwareRenderer(gl);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !software;
  } catch {
    return false;
  }
}
