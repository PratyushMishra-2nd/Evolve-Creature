// The crowd: hundreds of silhouettes in one draw call. Every body is a set of sausages, drawn by the graphics chip.
import { pose, type P, type Pen } from "./draw.ts";
import type { Genome } from "./genome.ts";
const VERT = `#version 300 es
in vec2 q; in vec4 ab; in vec2 r; in float t; uniform vec4 view; uniform float ratio; out vec2 p; flat out vec4 s; flat out vec2 k; flat out float m;
void main(){ m=t; vec2 d=ab.zw-ab.xy; float l=max(length(d),1e-4), e=max(r.x,r.y)+view.w*2.; vec2 u=d/l, n=vec2(-u.y,u.x), c=mix(ab.xy-u*e,ab.zw+u*e,q.x)+n*e*(q.y*2.-1.); p=c; s=ab; k=r; gl_Position=vec4(vec2((c.x-view.x)/view.z*2.-1.,(c.y-view.y)/ratio*2.-1.),0,1); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 p; flat in vec4 s; flat in vec2 k; flat in float m; uniform vec3 tone; uniform vec3 pale; uniform float px; out vec4 o;
void main(){ vec2 d=s.zw-s.xy; float t=clamp(dot(p-s.xy,d)/max(dot(d,d),1e-6),0.,1.), g=length(p-s.xy-d*t)-mix(k.x,k.y,t), a=clamp(.5-g/px,0.,1.); if(a<=0.) discard; o=vec4(mix(tone,pale,m)*a,a); }`;
export class Crowd {
  readonly canvas = document.createElement("canvas"); private gl: WebGL2RenderingContext | null; private data = new Float32Array(400 * 24 * 7); private n = 0; private place: { [k: string]: WebGLUniformLocation | null } = {};
  private lift = 0; private readonly pen: Pen = { sausage: (a, b) => this.add(a, b), triangle: (a, b, c) => { const m = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, r: Math.min(0.3, (a.r + b.r + c.r) / 2.4) }; this.add(a, m); this.add(b, m); this.add(c, m); }, foot: f => this.add({ x: f.x - f.r * 0.3, y: f.y - f.r * 0.15, r: f.r * 0.85 }, { x: f.x + f.r * 0.7, y: f.y - f.r * 0.15, r: f.r * 0.8 }) };
  constructor() {
    const gl = this.gl = this.canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false }); if (!gl) return; const make = (type: number, text: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); return s; }, p = gl.createProgram()!;
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.info(gl.getProgramInfoLog(p)); this.gl = null; return; } gl.useProgram(p);
    const buffer = (name: string, size: number, step: number, off: number, each: number) => { const at = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, step, off); gl.vertexAttribDivisor(at, each); };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); buffer("q", 2, 0, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); buffer("ab", 4, 28, 0, 1); buffer("r", 2, 28, 16, 1); buffer("t", 1, 28, 24, 1);
    for (const u of ["view", "ratio", "tone", "pale", "px"]) this.place[u] = gl.getUniformLocation(p, u); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  private add(a: P, b: P) { const d = this.data, k = this.n * 7, q = this.size; if (k + 7 > d.length) return; d[k] = a.x * q + this.right; d[k + 1] = a.y * q + this.lift; d[k + 2] = b.x * q + this.right; d[k + 3] = b.y * q + this.lift; d[k + 4] = a.r * q; d[k + 5] = b.r * q; d[k + 6] = this.pale; this.n++; }
  private size = 1; private right = 0; private pale = 0;
  start() { this.n = 0; }
  /** Adds a body, shrunk to `size` and moved `right` and `lift` metres. `pale` goes from the first tone at 0 to the second at 1. */
  body(b: Float64Array, o: number, g: Genome, size: number, right: number, lift: number, pale: number) { this.size = size; this.right = right; this.lift = lift; this.pale = pale; pose(b, o, g, this.pen); }
  /** Draws what was added. The picture is `w` by `h` pixels, `scale` pixels to a metre, with the ground `line` pixels down. */
  draw(w: number, h: number, scale: number, line: number, tone: string, pale: string): HTMLCanvasElement | null {
    const gl = this.gl; if (!gl || !this.n || gl.isContextLost()) return null; if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(this.place.view!, 0, -(h - line) / scale, w / scale, 1 / scale); gl.uniform1f(this.place.ratio!, h / scale); gl.uniform1f(this.place.px!, 1 / scale); const n = (t: string, i: number) => parseInt(t.slice(i, i + 2), 16) / 255; for (const [u, t] of [[this.place.tone!, tone], [this.place.pale!, pale]] as const) gl.uniform3f(u, n(t, 1), n(t, 3), n(t, 5));
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * 7), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); return this.canvas;
  }
}
