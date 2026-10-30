// The HUD's one draw pass on raw WebGL2, in the style of Black Flag's QuadPass: the instance stream goes up as it is, one
// instanced draw a stream, six corners made from gl_VertexID (no vertex buffer). The shader is the Three overlay material's
// (render/overlayMaterial.ts) in GLSL ES 3.00 without Three's chunks: the colours are sRGB already and go out as they come,
// premultiplied. The program is made with the pass, so it never compiles in the middle of a frame.
import { HudError } from "../../contracts/errors.js";
import { INSTANCE_FLOATS, type HudInstanceStream } from "../overlayInstances.js";

const VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 iMatrix;
layout(location = 1) in vec4 iPlace;
layout(location = 2) in vec4 iParams;
layout(location = 3) in vec4 iUvRect;
out vec2 vUv;
flat out vec3 vColor;
flat out float vShape;
flat out vec4 vParams;
flat out vec4 vUvRect;
const vec2 CORNERS[6] = vec2[6](vec2(0.0, 0.0), vec2(1.0, 0.0), vec2(1.0, 1.0), vec2(0.0, 0.0), vec2(1.0, 1.0), vec2(0.0, 1.0));
void main() {
  vec2 uv = CORNERS[gl_VertexID];
  vec2 p = uv - 0.5;
  vUv = uv;
  float c = iPlace.z;
  vColor = vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0;
  vShape = iPlace.w;
  vParams = iParams;
  vUvRect = iUvRect;
  gl_Position = vec4(iMatrix.x * p.x + iMatrix.z * p.y + iPlace.x, iMatrix.y * p.x + iMatrix.w * p.y + iPlace.y, 0.0, 1.0);
}
`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D map;
uniform float useMap;
in vec2 vUv;
flat in vec3 vColor;
flat in float vShape;
flat in vec4 vParams;
flat in vec4 vUvRect;
layout(location = 0) out vec4 outColor;
float aastep(float edge, float value) {
  float w = max(1.0e-5, fwidth(value));
  return smoothstep(edge - w, edge + w, value);
}
float rounded(vec2 uv, float radius) {
  vec2 p = uv * 2.0 - 1.0;
  vec2 d = abs(p) - (1.0 - radius);
  float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
  return 1.0 - aastep(0.0, dist);
}
float ring(vec2 uv, float inner, float start, float sweep) {
  vec2 p = uv * 2.0 - 1.0;
  float r = length(p);
  float inRing = aastep(inner, r) * (1.0 - aastep(1.0, r));
  float rel = mod(atan(p.y, p.x) - start + 6.2831853, 6.2831853);
  float limit = abs(sweep);
  float inSweep = limit >= 6.2831853 - 0.001 ? 1.0 : 1.0 - aastep(limit, rel);
  return inRing * inSweep;
}
float rectCover(vec2 uv) {
  vec2 fw = max(vec2(1.0e-5), fwidth(uv));
  vec2 edge = smoothstep(vec2(0.0), fw, uv) * smoothstep(vec2(0.0), fw, 1.0 - uv);
  return edge.x * edge.y;
}
float roundedDistance(vec2 p, vec2 halfSize, float radius) {
  vec2 d = abs(p) - (halfSize - radius);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}
float glow(vec2 uv, vec4 g, float inset) {
  vec2 p = (uv - 0.5) * g.xy;
  float spread = max(g.z, 1.0e-3);
  if (inset > 0.5) {
    vec2 halfSize = g.xy * 0.5;
    float d = roundedDistance(p, halfSize, min(g.w, min(halfSize.x, halfSize.y)));
    float t = clamp(1.0 + d / spread, 0.0, 1.0);
    return t * t;
  }
  vec2 halfSize = max(g.xy * 0.5 - spread, vec2(0.0));
  float d = roundedDistance(p, halfSize, min(g.w, min(halfSize.x, halfSize.y)));
  float t = clamp(1.0 - d / spread, 0.0, 1.0);
  return t * t * t;
}
void main() {
  float alpha = 1.0;
  vec4 sampleColor = vec4(1.0);
  if (vShape > 5.5 && vShape < 6.5) {
    float g = glow(vUv, vUvRect, vParams.x) * vParams.w;
    if (g < 0.002) discard;
    outColor = vec4(vColor * g, g * 0.35);
    return;
  }
  if (vShape > 6.5) {
    float period = max(2.0, vParams.x);
    float row = mod(gl_FragCoord.y + vParams.z, period);
    float a = (row < period * 0.5 ? vParams.y : 0.0) * vParams.w;
    if (a < 0.002) discard;
    outColor = vec4(vColor * a, a);
    return;
  }
  if (vShape < 4.5 && (vUv.x < vUvRect.x || vUv.y < vUvRect.y || vUv.x > vUvRect.z || vUv.y > vUvRect.w)) discard;
  if (vShape > 0.5 && vShape < 1.5) alpha = rounded(vUv, max(0.02, vParams.x));
  else if (vShape > 2.5 && vShape < 3.5) alpha = ring(vUv, clamp(vParams.x, 0.0, 0.99), vParams.y, vParams.z);
  else if (vShape < 0.5) alpha = rectCover(vUv);
  if (useMap > 0.5 && vShape > 3.5) {
    sampleColor = texture(map, mix(vUvRect.xy, vUvRect.zw, vUv));
    if (vParams.y > 0.5) {
      alpha *= step(0.5, sampleColor.a);
    } else {
      float sd = sampleColor.a;
      float w = max(0.02, fwidth(sd) * 0.75);
      alpha *= smoothstep(0.5 - w, 0.5 + w, sd);
    }
  }
  float a = alpha * vParams.w;
  if (a < 0.01) discard;
  outColor = vec4(vColor * sampleColor.rgb * a, a);
}
`;

/** What a draw goes into: a framebuffer (null: the canvas) and its size in device pixels. */
export type HudPassTarget = Readonly<{
  framebuffer: WebGLFramebuffer | null;
  width: number;
  height: number;
}>;

export class HudInstancePass {
  private readonly program: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private readonly uMap: WebGLUniformLocation | null;
  private readonly uUseMap: WebGLUniformLocation | null;
  private bytes = 0;
  private drawsThisFrame = 0;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.program = compileProgram(gl, VERT, FRAG);
    this.uMap = gl.getUniformLocation(this.program, "map");
    this.uUseMap = gl.getUniformLocation(this.program, "useMap");
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const stride = INSTANCE_FLOATS * 4;
    for (let location = 0; location < 4; location += 1) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 4, gl.FLOAT, false, stride, location * 16);
      gl.vertexAttribDivisor(location, 1);
    }
    gl.bindVertexArray(null);
  }

  /** Draw calls since the last `begin`. */
  get draws(): number {
    return this.drawsThisFrame;
  }

  /** Bind the target and the pass state: premultiplied blend, no depth, stencil, scissor or culling. */
  begin(target: HudPassTarget): void {
    const gl = this.gl;
    this.drawsThisFrame = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.width, target.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.CULL_FACE);
    gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
  }

  /** Draw a stream's instances in order, sampling `atlas` (null: untextured shapes). */
  draw(stream: HudInstanceStream, atlas: WebGLTexture | null): void {
    if (stream.count === 0) return;
    const gl = this.gl;
    const floats = stream.count * INSTANCE_FLOATS;
    if (floats * 4 > this.bytes) {
      this.bytes = Math.max(floats * 4, this.bytes * 2, 1 << 14);
      gl.bufferData(gl.ARRAY_BUFFER, this.bytes, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, stream.data, 0, floats);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.uniform1i(this.uMap, 0);
    gl.uniform1f(this.uUseMap, atlas ? 1 : 0);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, stream.count);
    this.drawsThisFrame += 1;
  }

  /** Leave GL as a Black Flag pass finds it: normal premultiplied blend, nothing bound. */
  end(): void {
    const gl = this.gl;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(null);
  }

  destroy(): void {
    const gl = this.gl;
    gl.deleteProgram(this.program);
    gl.deleteVertexArray(this.vao);
    gl.deleteBuffer(this.buffer);
  }
}

function compileProgram(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
): WebGLProgram {
  const program = gl.createProgram();
  const stages: WebGLShader[] = [];
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new HudError("BACKEND_FAILED", "WebGL2 could not create a HUD shader.");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    stages.push(shader);
  }
  gl.linkProgram(program);
  const linked = gl.getProgramParameter(program, gl.LINK_STATUS) === true;
  const log = linked
    ? ""
    : stages
        .map((shader) => gl.getShaderInfoLog(shader) ?? "")
        .concat(gl.getProgramInfoLog(program) ?? "")
        .filter(Boolean)
        .join("\n");
  for (const shader of stages) gl.deleteShader(shader);
  if (!linked) {
    gl.deleteProgram(program);
    throw new HudError("BACKEND_FAILED", `HUD WebGL2 program failed to link: ${log}`);
  }
  return program;
}
