"use client";

import { useEffect, type RefObject } from "react";

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

interface ShaderOptions {
  fragment: string;
  /** Pixels drawn per CSS pixel (before the screen's own density, capped at 2). */
  quality: number;
  /** A transparent background, for a shape drawn over the page. */
  transparent?: boolean;
  /** Set the shader's fixed uniforms once it's compiled. */
  setup?: (gl: WebGLRenderingContext, uniform: (name: string) => WebGLUniformLocation | null) => void;
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

/**
 * Draws a full-canvas fragment shader into `ref`'s canvas, every frame, with the uniforms
 * uRes (pixels), uTime (seconds) and uMouse (-1 to 1 each way, eased).
 *
 * Kept cheap: paused while off screen or in a background tab, one still frame when the visitor
 * asks for less motion, and nothing at all where WebGL isn't available (so whatever CSS sits
 * behind the canvas shows). The canvas starts hidden and fades in once it has a picture.
 */
export function useShaderCanvas(ref: RefObject<HTMLCanvasElement | null>, options: ShaderOptions) {
  const { fragment, quality, transparent = false, setup } = options;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      antialias: false,
      alpha: transparent,
      premultipliedAlpha: transparent,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();
    if (!vs || !fs || !program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    // One triangle that covers the canvas.
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const uRes = uniform("uRes");
    const uTime = uniform("uTime");
    const uMouse = uniform("uMouse");
    setup?.(gl, uniform);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let visible = true;
    let frame = 0;
    // A random start, so each canvas begins somewhere different.
    const start = performance.now() - Math.random() * 60_000;

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2) * quality;
      const width = Math.max(1, Math.round(canvas.clientWidth * scale));
      const height = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };

    const draw = (now: number) => {
      resize();
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      if (transparent) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now: number) => {
      frame = 0;
      draw(now);
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(loop);
    };
    const play = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };

    draw(performance.now());
    canvas.style.opacity = "1";
    play();

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play();
    });
    observer.observe(canvas);
    const onVisibility = () => !document.hidden && play();
    const onMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      mouse.tx = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width - 0.5) * 2));
      mouse.ty = Math.max(-1, Math.min(1, -((event.clientY - box.top) / box.height - 0.5) * 2));
    };
    const onResize = () => reduced.matches && draw(performance.now());
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    reduced.addEventListener("change", play);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      reduced.removeEventListener("change", play);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    // `setup` is read once, when the canvas is first drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, fragment, quality, transparent]);
}
