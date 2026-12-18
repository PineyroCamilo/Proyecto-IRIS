// A small WebGL 2 drawing engine, made for this park: one light that casts
// shadows, a sky, fog, water and painted materials computed on the card. It
// loads nothing: no textures, no models, no library.
import { STRIDE, type Geo } from './mold';

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform mat4 uView, uProj, uShadow; uniform vec3 uEye, uSun, uSunCol, uSkyCol, uGround, uFog; uniform float uTime, uNight, uFar; uniform vec2 uSize;
vec3 lin(vec3 c) { return c * c * (c * 0.305306 + 0.682171) + c * 0.012523; }
vec3 srgb(vec3 c) { c = max(c, 0.0); return max(1.055 * pow(c, vec3(0.41667)) - 0.055, 0.0); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * 0.5 + noise(p * 2.03 + 7.1) * 0.28 + noise(p * 4.1 + 3.7) * 0.14 + 0.04; }
vec3 skyAt(vec3 d) {
  float h = max(d.y, 0.0); vec3 top = mix(uSkyCol, uSkyCol * vec3(0.56, 0.76, 0.96), smoothstep(0.0, 0.75, h));
  float s = max(dot(d, uSun), 0.0); vec3 c = mix(uFog, top, smoothstep(-0.02, 0.28, d.y));
  return c + uSunCol * (pow(s, 900.0) * 5.0 + pow(s, 24.0) * 0.16) * (1.0 - uNight);
}
`;
const PLACE = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aExt; layout(location=4) in vec4 iPos; layout(location=5) in vec4 iRot;
vec3 turn(vec3 p) { float c = cos(iRot.y), s = sin(iRot.y); p = vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); c = cos(iRot.x); s = sin(iRot.x); return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); }
vec3 place(float m) {
  vec3 w = turn(aPos * vec3(1.0, iRot.z, 1.0) * iPos.w) + iPos.xyz;
  if (m > 12.5 && m < 13.5) { float k = max(0.0, aPos.y) * iPos.w; w.xz += vec2(sin(uTime * 1.3 + iPos.x + w.y * 2.0), cos(uTime * 1.1 + iPos.z)) * 0.016 * k; }
  return w;
}
`;
const SOLID_V = `${COMMON}${PLACE}
out vec3 vW, vL, vN, vM; flat out vec4 vC; out float vLit; flat out float vTint;
void main() {
  float m = floor(aCol.a * 255.0 + 0.5); vec3 w = place(m); vW = w; vL = aPos * iPos.w; vN = turn(aNor); vM = aNor; vC = vec4(aCol.rgb, m); vLit = aExt.x; vTint = iRot.w;
  vec4 v = uView * vec4(w, 1.0); float lift = aExt.y * 255.0 * 0.0035; v.xyz *= 1.0 - min(0.3, lift * (0.4 + 0.05 * length(v.xyz)) / max(length(v.xyz), 0.4));
  gl_Position = uProj * v;
}`;
const SOLID_F = `${COMMON}
uniform sampler2DShadow uMap; uniform float uShadows;
in vec3 vW, vL, vN, vM; flat in vec4 vC; in float vLit; flat in float vTint; out vec4 oCol;
// A line every "gap", as sharp as the distance allows.
float rule(float v, float gap, float w) { float q = v / gap, f = fwidth(q), d = abs(fract(q - 0.5) - 0.5), k = w / gap; return (1.0 - smoothstep(k, k + f * 1.4, d)) * clamp(1.3 - f * 2.2, 0.0, 1.0); }
float shade(vec3 w, vec3 n) {
  vec4 p = uShadow * vec4(w + n * 0.03, 1.0); vec3 q = p.xyz * 0.5 + 0.5; vec2 e = abs(q.xy - 0.5); if (max(e.x, e.y) > 0.495 || uShadows < 0.5) return 1.0;
  float s = 0.0; vec2 px = 1.0 / vec2(textureSize(uMap, 0)); q.z -= 0.0011;
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i % 2, i / 2) * 1.5 - 0.75; s += texture(uMap, vec3(q.xy + o * px, q.z)); }
  return mix(s * 0.25, 1.0, smoothstep(0.42, 0.495, max(e.x, e.y)));
}
void main() {
  int m = int(vC.a + 0.5); vec3 N = normalize(vN), V = normalize(uEye - vW); if (dot(N, V) < 0.0) N = -N;
  float dist = length(uEye - vW); vec3 a = vC.rgb; vec3 n = abs(normalize(vM)); if (vTint > 0.0) a *= 0.86 + 0.28 * fract(vTint);
  if (m == 9 && uNight < 0.15) discard;
  // Coordinates along and up the surface, in its own space.
  vec2 uv = n.y > 0.75 ? vL.xz : vec2(n.x > n.z ? vL.z : vL.x, vL.y); bool slope = n.y > 0.3 && n.y < 0.95;
  if (slope) uv = vec2(n.x > n.z ? vL.z : vL.x, n.x > n.z ? vL.x : vL.z);
  float gloss = 0.0, grain = 0.0, emit = 0.0; vec3 bump = vec3(0.0);
  if (m == 1) { float r = 0.062, c = 0.15, row = floor(uv.y / r); vec2 u = vec2(uv.x + mod(row, 2.0) * c * 0.5, uv.y); float j = max(rule(u.y, r, 0.005), rule(u.x, c, 0.005)); float t = hash(vec2(floor(u.x / c), row)); float far = smoothstep(26.0, 8.0, dist); a *= mix(1.0, 0.84 + t * 0.3, far); a = mix(a, a * 1.32 + 0.07, j * 0.7); }
  else if (m == 2) { float k = uv.x / 0.1, f = fwidth(k); float w = sin(k * 6.2832); a *= 1.0 + w * 0.1 * clamp(1.2 - f * 2.5, 0.0, 1.0); bump = (n.x > n.z ? vec3(0, 0, 1) : vec3(1, 0, 0)) * cos(k * 6.2832) * 0.28 * clamp(1.2 - f * 2.5, 0.0, 1.0); gloss = 0.22; }
  else if (m == 3) { float b = 0.1, row = floor(uv.y / b); a *= 0.86 + 0.24 * hash(vec2(row, floor(uv.x / 1.3 + row * 0.37))); a *= 0.93 + 0.12 * noise(vec2(uv.x * 3.0, uv.y * 60.0)); a = mix(a, a * 0.55, rule(uv.y, b, 0.004)); }
  else if (m == 4) { float r = 0.16, c = 0.34, row = floor(uv.y / r); vec2 u = vec2(uv.x + mod(row, 2.0) * c * 0.5, uv.y); a *= 0.9 + 0.16 * hash(vec2(floor(u.x / c), row)); a = mix(a, a * 0.72, max(rule(u.y, r, 0.005), rule(u.x, c, 0.005))); }
  else if (m == 6) { float r = 0.12, c = 0.13, row = floor(uv.y / r); vec2 u = vec2(uv.x + mod(row, 2.0) * c * 0.5, uv.y); float far = clamp(1.2 - fwidth(uv.x / c) * 2.0, 0.0, 1.0); a *= mix(1.0, 0.84 + 0.3 * hash(vec2(floor(u.x / c), row)), far); a = mix(a, a * 0.6, rule(u.y, r, 0.008)); bump = (n.x > n.z ? vec3(0, 0, 1) : vec3(1, 0, 0)) * cos(u.x / c * 6.2832) * 0.3 * far; }
  else if (m == 7) { a = mix(a, a * 0.74, max(rule(uv.x, 0.5, 0.006), rule(uv.y, 0.5, 0.006))); gloss = 0.25; }
  else if (m == 10) { float g = fbm(vW.xz * 0.16) , h = noise(vW.xz * 1.7), k = noise(vW.xz * 9.0); a = mix(a * vec3(0.86, 0.94, 0.8), a * vec3(1.14, 1.08, 0.94), smoothstep(0.25, 0.7, g)); a *= 0.9 + 0.12 * h + 0.1 * k * smoothstep(30.0, 6.0, dist); }
  else if (m == 11) { a *= 0.93 + 0.1 * noise(vW.xz * 22.0) + 0.06 * noise(vW.xz * 1.3); }
  else if (m == 16) { float k = noise(vW.xz * 2.2), g = noise(vW.xz * 26.0); float p = smoothstep(0.72, 0.8, noise(vW.xz * 17.0 + 4.0)) * smoothstep(12.0, 4.0, dist); a *= 0.92 + 0.1 * k + 0.08 * g * smoothstep(22.0, 5.0, dist) + p * 0.1; }
  else if (m == 13) { a *= 0.84 + 0.3 * noise(vec2(vL.x + vL.y * 0.7, vL.z - vL.y * 0.6) * 11.0); a = a * (0.92 + 0.3 * smoothstep(0.1, 1.6, vL.y)) + vec3(0.03, 0.028, 0.0); }
  else if (m == 15) { float t = vLit * 255.0 > 100.0 ? vL.x : vL.z; float s = vLit * 255.0 > 100.0 ? 1.0 : -1.0; a = mix(a, a * 1.9 + 0.02, rule(t - 0.0, 0.25, 0.012)); a *= 0.95; }
  else if (m == 0 || m == 17) { a *= 0.965 + 0.06 * noise(uv * 5.0); }
  vec3 alb = lin(a); if (dot(bump, bump) > 0.0) N = normalize(N + bump);
  float sun = max(dot(N, uSun), 0.0); float sh = sun > 0.0 ? shade(vW, N) : 0.0;
  if (m == 13) { sh = shade(vW + uSun * 0.1, N); sun = sun * 0.72 + 0.28; }
  // Walls darken where they meet the ground.
  float ao = n.y > 0.75 ? 1.0 : mix(0.7, 1.0, smoothstep(-0.05, 0.7, vW.y));
  vec3 sky = lin(uSkyCol), bounce = lin(uGround); vec3 amb = mix(bounce, sky, N.y * 0.5 + 0.5) * ao;
  vec3 c = alb * (amb * 0.74 + lin(uSunCol) * sun * sh * 1.5);
  vec3 R = reflect(-V, N), H = normalize(V + uSun); float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  if (gloss > 0.0) c += lin(uSunCol) * pow(max(dot(N, H), 0.0), 40.0) * gloss * sh + sky * fres * gloss * 0.5;
  if (m == 8 || m == 5) { vec3 s = lin(skyAt(vec3(R.x, abs(R.y), R.z))); float k = 0.16 + 0.6 * fres; c = mix(c * 0.75, s, k) + lin(uSunCol) * pow(max(dot(N, H), 0.0), 160.0) * sh * 1.4; c += vec3(1.0, 0.62, 0.26) * vLit * uNight * 0.9; }
  if (m == 9) c = vec3(1.0, 0.6, 0.24) * vLit * uNight * 1.3;
  if (m == 14) c = mix(alb * 0.9, vec3(1.0, 0.78, 0.42) * 2.0, (uNight * 0.85 + 0.12) * vLit);
  if (m == 12) {
    vec2 p = vW.xz; float t = uTime * 0.35; vec2 g = vec2(noise(p * 2.1 + vec2(t, t * 1.7)) - noise(p * 2.1 + vec2(t + 0.35, t * 1.7)), noise(p * 2.1 + vec2(t, t * 1.7)) - noise(p * 2.1 + vec2(t, t * 1.7 + 0.35))) * smoothstep(60.0, 4.0, dist);
    vec3 W = normalize(vec3(g.x * 0.5, 1.0, g.y * 0.5)), Q = reflect(-V, W); float f = 0.08 + 0.75 * pow(1.0 - max(dot(W, V), 0.0), 4.0);
    c = mix(lin(a) * (sky * 0.65 + lin(uSunCol) * (0.25 + 0.5 * sh)), lin(skyAt(vec3(Q.x, abs(Q.y), Q.z))), f) + lin(uSunCol) * pow(max(dot(normalize(V + uSun), W), 0.0), 320.0) * 2.2 * (1.0 - uNight);
  }
  float f = 1.0 - exp(-pow(dist / uFar, 1.7)); c = mix(c, lin(skyAt(normalize(vec3(-V.x, max(-V.y, 0.0) * 0.4, -V.z)))), clamp(f, 0.0, 1.0));
  c = c / (1.0 + c * 0.16); oCol = vec4(srgb(c), 1.0);
}`;
const DEEP_V = `${COMMON}${PLACE}
void main() { float m = floor(aCol.a * 255.0 + 0.5); gl_Position = uShadow * vec4(place(m), 1.0); if (m == 9.0 || m == 14.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
const DEEP_F = `#version 300 es
precision mediump float; void main() {}`;
const SKY_V = `${COMMON}
out vec2 vP; void main() { vP = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0; gl_Position = vec4(vP, 0.99999, 1.0); }`;
const SKY_F = `${COMMON}
uniform mat4 uInv; in vec2 vP; out vec4 oCol;
void main() {
  vec4 p = uInv * vec4(vP, 1.0, 1.0); vec3 d = normalize(p.xyz / p.w - uEye), c = skyAt(d);
  if (d.y > 0.01) {
    vec2 q = d.xz / (d.y + 0.16) * 1.15 + uTime * 0.004; float k = fbm(q), l = fbm(q + uSun.xz * 0.14); float cov = smoothstep(0.43, 0.68, k) * smoothstep(0.01, 0.2, d.y);
    vec3 light = mix(uSunCol * 0.35 + uSkyCol * 0.72, uSkyCol * 0.8, smoothstep(-0.02, 0.14, l - k + 0.06)); c = mix(c, light, cov * (0.88 - 0.5 * uNight));
    vec2 s = floor(d.xz / (d.y + 0.35) * 170.0); float st = hash(s); if (st > 0.9965) c += vec3(0.9, 0.92, 1.0) * uNight * (1.0 - cov) * (st - 0.9965) * 230.0 * (0.7 + 0.3 * sin(uTime * 2.0 + st * 900.0)) * smoothstep(0.02, 0.3, d.y);
    vec3 moon = normalize(vec3(-0.45, 0.52, -0.5)); float mn = dot(d, moon); c += vec3(0.95, 0.93, 0.84) * uNight * (smoothstep(0.9993, 0.9996, mn) + pow(max(mn, 0.0), 300.0) * 0.22);
  }
  oCol = vec4(c, 1.0);
}`;
const PUFF_V = `${COMMON}
layout(location=0) in vec4 iAt; layout(location=1) in vec4 iTone; out vec2 vP; out vec4 vC; flat out float vK;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vP = q; vC = iTone; vK = iTone.a < 0.0 ? 1.0 : 0.0; vec4 v = uView * vec4(iAt.xyz, 1.0); v.xy += q * iAt.w; float d = length(v.xyz); v.xyz *= 1.0 - min(0.2, iAt.w * 0.25 / d); gl_Position = uProj * v; }`;
const PUFF_F = `${COMMON}
in vec2 vP; in vec4 vC; flat in float vK; out vec4 oCol;
void main() { float r = dot(vP, vP); if (r > 1.0) discard; float a = (1.0 - r) * (1.0 - r); if (vK > 0.5) oCol = vec4(vC.rgb * a * -vC.a, 0.0); else { vec3 c = vC.rgb * mix(1.0, 0.34, uNight); float k = smoothstep(0.0, 0.5, 1.0 - r) * vC.a; oCol = vec4(c * k * (0.9 + 0.16 * vP.y), k); } }`;
const SIGN_V = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUv; out vec2 vT; out vec3 vW; void main() { vT = aUv; vW = aPos; vec4 v = uView * vec4(aPos, 1.0); v.xyz *= 1.0 - min(0.1, 0.012 / length(v.xyz) * (1.0 + length(v.xyz) * 0.2)); gl_Position = uProj * v; }`;
const SIGN_F = `${COMMON}
uniform sampler2D uText; in vec2 vT; in vec3 vW; out vec4 oCol;
void main() { vec4 t = texture(uText, vT); if (t.a < 0.02) discard; vec3 c = lin(t.rgb) * mix(1.0, 0.62, uNight); float d = length(uEye - vW), f = 1.0 - exp(-pow(d / uFar, 1.7)); c = mix(c, lin(uFog), f); oCol = vec4(srgb(c), 1.0) * t.a; }`;

export interface Mesh { vao: WebGLVertexArrayObject; n: number; vbo: WebGLBuffer; ibo: WebGLBuffer }
export interface Light { view: Float32Array; proj: Float32Array; inv: Float32Array; shadow: Float32Array; eye: [number, number, number]; sun: [number, number, number]; sunCol: number[]; sky: number[]; ground: number[]; fog: number[]; night: number; time: number; far: number }
interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }

export class Painter {
  readonly gl: WebGL2RenderingContext;
  private solid: Prog; private deep: Prog; private sky: Prog; private puff: Prog; private sign: Prog;
  private inst: WebGLBuffer;
  private map: { f: WebGLFramebuffer; t: WebGLTexture; size: number } | null = null;
  private empty: WebGLVertexArrayObject;
  private puffs: { vao: WebGLVertexArrayObject; b: WebGLBuffer };
  private signs: { vao: WebGLVertexArrayObject; b: WebGLBuffer; n: number; tex: WebGLTexture };
  calls = 0; tris = 0;
  private cur!: Prog;

  static able(): boolean { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } }
  constructor(readonly canvas: HTMLCanvasElement, smooth: boolean) {
    const gl = canvas.getContext('webgl2', { antialias: smooth, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.solid = this.make(SOLID_V, SOLID_F); this.deep = this.make(DEEP_V, DEEP_F); this.sky = this.make(SKY_V, SKY_F); this.puff = this.make(PUFF_V, PUFF_F); this.sign = this.make(SIGN_V, SIGN_F);
    this.inst = gl.createBuffer()!; this.empty = gl.createVertexArray()!;
    const pv = gl.createVertexArray()!, pb = gl.createBuffer()!; gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pb); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } this.puffs = { vao: pv, b: pb };
    const sv = gl.createVertexArray()!, sb = gl.createBuffer()!, tex = gl.createTexture()!; gl.bindVertexArray(sv); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); this.signs = { vao: sv, b: sb, n: 0, tex };
    gl.bindVertexArray(null);
  }
  private make(v: string, f: string): Prog {
    const { gl } = this, p = gl.createProgram()!;
    for (const [k, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(k)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
    const u: Prog['u'] = {}; const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number; for (let i = 0; i < count; i++) { const a = gl.getActiveUniform(p, i)!; u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  mesh(g: Geo): Mesh {
    const { gl } = this, vao = gl.createVertexArray()!, vbo = gl.createBuffer()!, ibo = gl.createBuffer()!;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, g.bytes(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, STRIDE, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, STRIDE, 16); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, true, STRIDE, 20);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); for (const i of [4, 5]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.index), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, vbo, ibo, n: g.index.length };
  }
  free(m: Mesh): void { const { gl } = this; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vbo); gl.deleteBuffer(m.ibo); }
  /** Every place of the frame goes up in one go; each draw points to its part. */
  places(data: Float32Array): void { const { gl } = this; gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); }
  draw(m: Mesh, from: number, count: number): void {
    const { gl } = this; if (!count) return; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, from * 32); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, from * 32 + 16);
    gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, count); this.calls++; this.tris += (m.n / 3) * count;
  }
  private common(q: Prog, l: Light): void {
    const { gl } = this, { u } = q; gl.useProgram(q.p); this.cur = q;
    const m4 = (k: string, v: Float32Array) => { if (u[k]) gl.uniformMatrix4fv(u[k], false, v); }, v3 = (k: string, v: number[]) => { if (u[k]) gl.uniform3f(u[k], v[0]!, v[1]!, v[2]!); }, f1 = (k: string, v: number) => { if (u[k]) gl.uniform1f(u[k], v); };
    m4('uView', l.view); m4('uProj', l.proj); m4('uShadow', l.shadow); m4('uInv', l.inv); v3('uEye', l.eye); v3('uSun', l.sun); v3('uSunCol', l.sunCol); v3('uSkyCol', l.sky); v3('uGround', l.ground); v3('uFog', l.fog); f1('uTime', l.time); f1('uNight', l.night); f1('uFar', l.far);
  }
  shadow(size: number, l: Light, body: () => void): void {
    const { gl } = this;
    if (this.map?.size !== size) {
      if (this.map) { gl.deleteFramebuffer(this.map.f); gl.deleteTexture(this.map.t); }
      const t = gl.createTexture()!, f = gl.createFramebuffer()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); this.map = { f, t, size };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.map!.f); gl.viewport(0, 0, size, size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); this.common(this.deep, l); body(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  begin(l: Light, shadows: boolean): void {
    const { gl } = this; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
    this.common(this.solid, l); gl.activeTexture(gl.TEXTURE0); if (this.map) gl.bindTexture(gl.TEXTURE_2D, this.map.t); gl.uniform1i(this.solid.u.uMap!, 0); gl.uniform1f(this.solid.u.uShadows!, shadows && this.map ? 1 : 0);
  }
  drawSky(l: Light): void { const { gl } = this; this.common(this.sky, l); gl.depthMask(false); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); }
  text(source: HTMLCanvasElement, quads: Float32Array): void {
    const { gl } = this, s = this.signs; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferData(gl.ARRAY_BUFFER, quads, gl.STATIC_DRAW); s.n = quads.length / 5;
  }
  drawSigns(l: Light): void { const { gl } = this, s = this.signs; if (!s.n) return; this.common(this.sign, l); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.uniform1i(this.sign.u.uText!, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(s.vao); gl.drawArrays(gl.TRIANGLES, 0, s.n); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); }
  drawPuffs(l: Light, data: Float32Array, n: number): void {
    const { gl } = this; if (!n) return; this.common(this.puff, l); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.puffs.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffs.b); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 8), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  get program(): WebGLProgram { return this.cur.p; }
}

export type M4 = Float32Array;
export const perspective = (fov: number, aspect: number, n: number, f: number): M4 => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); };
export const ortho = (r: number, n: number, f: number): M4 => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
export function look(eye: number[], dir: number[], up: number[] = [0, 1, 0]): M4 {
  const f = unit(dir), s = unit(cross(f, up)), u = cross(s, f), d = (a: number[]) => a[0]! * eye[0]! + a[1]! * eye[1]! + a[2]! * eye[2]!;
  return new Float32Array([s[0]!, u[0]!, -f[0]!, 0, s[1]!, u[1]!, -f[1]!, 0, s[2]!, u[2]!, -f[2]!, 0, -d(s), -d(u), d(f), 1]);
}
export function mul(a: M4, b: M4): M4 { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r]! * b[c * 4]! + a[r + 4]! * b[c * 4 + 1]! + a[r + 8]! * b[c * 4 + 2]! + a[r + 12]! * b[c * 4 + 3]!; return o; }
/** Enough for a view times a projection. */
export function invert(m: M4): M4 {
  const o = new Float32Array(16), a = Array.from(m), b = Array.from({ length: 16 }, (_, i): number => (i % 5 ? 0 : 1));
  for (let c = 0; c < 4; c++) { let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(a[c * 4 + r]!) > Math.abs(a[c * 4 + p]!)) p = r; for (let k = 0; k < 4; k++) { [a[k * 4 + c], a[k * 4 + p]] = [a[k * 4 + p]!, a[k * 4 + c]!]; [b[k * 4 + c], b[k * 4 + p]] = [b[k * 4 + p]!, b[k * 4 + c]!]; } const d = a[c * 4 + c]! || 1e-9; for (let k = 0; k < 4; k++) { a[k * 4 + c]! /= d; b[k * 4 + c]! /= d; } for (let r = 0; r < 4; r++) if (r !== c) { const f = a[c * 4 + r]!; for (let k = 0; k < 4; k++) { a[k * 4 + r]! -= f * a[k * 4 + c]!; b[k * 4 + r]! -= f * b[k * 4 + c]!; } } }
  o.set(b); return o;
}
export const cross = (a: number[], b: number[]): number[] => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
export const unit = (a: number[]): number[] => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
