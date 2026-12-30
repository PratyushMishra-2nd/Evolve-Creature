// The crowd: hundreds of silhouettes in one draw call. Every body is a set of sausages, drawn by the graphics chip.
import { pose, type P, type Pen } from "./draw.ts";
import type { Genome } from "./genome.ts";
const VERT = `#version 300 es
in vec2 q; in vec4 ab; in vec2 r; uniform vec4 view; uniform float ratio; out vec2 p; flat out vec4 s; flat out vec2 k;
void main(){ vec2 d=ab.zw-ab.xy; float l=max(length(d),1e-4), m=max(r.x,r.y)+view.w*2.; vec2 u=d/l, n=vec2(-u.y,u.x), c=mix(ab.xy-u*m,ab.zw+u*m,q.x)+n*m*(q.y*2.-1.); p=c; s=ab; k=r; gl_Position=vec4(vec2((c.x-view.x)/view.z*2.-1.,(c.y-view.y)/ratio*2.-1.),0,1); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 p; flat in vec4 s; flat in vec2 k; uniform vec3 tone; uniform float px; out vec4 o;
void main(){ vec2 d=s.zw-s.xy; float t=clamp(dot(p-s.xy,d)/max(dot(d,d),1e-6),0.,1.), g=length(p-s.xy-d*t)-mix(k.x,k.y,t), a=clamp(.5-g/px,0.,1.); if(a<=0.) discard; o=vec4(tone*a,a); }`;
export class Crowd {
  readonly canvas = document.createElement("canvas"); private gl: WebGL2RenderingContext | null; private data = new Float32Array(400 * 24 * 6); private n = 0; private place: { [k: string]: WebGLUniformLocation | null } = {};
  private lift = 0; private readonly pen: Pen = { sausage: (a, b) => this.add(a, b), triangle: (a, b, c) => { const m = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, r: Math.min(0.3, (a.r + b.r + c.r) / 2.4) }; this.add(a, m); this.add(b, m); this.add(c, m); }, foot: f => this.add({ x: f.x - f.r * 0.3, y: f.y - f.r * 0.15, r: f.r * 0.85 }, { x: f.x + f.r * 0.7, y: f.y - f.r * 0.15, r: f.r * 0.8 }) };
  constructor() {
    const gl = this.gl = this.canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false }); if (!gl) return; const make = (type: number, text: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); return s; }, p = gl.createProgram()!;
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.info(gl.getProgramInfoLog(p)); this.gl = null; return; } gl.useProgram(p);
    const buffer = (name: string, size: number, step: number, off: number, each: number) => { const at = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, step, off); gl.vertexAttribDivisor(at, each); };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); buffer("q", 2, 0, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); buffer("ab", 4, 24, 0, 1); buffer("r", 2, 24, 16, 1);
    for (const u of ["view", "ratio", "tone", "px"]) this.place[u] = gl.getUniformLocation(p, u); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  private add(a: P, b: P) { const d = this.data, k = this.n * 6; if (k + 6 > d.length) return; d[k] = a.x - this.off; d[k + 1] = a.y + this.lift; d[k + 2] = b.x - this.off; d[k + 3] = b.y + this.lift; d[k + 4] = a.r; d[k + 5] = b.r; this.n++; }
  private off = 0;
  start(left: number) { this.n = 0; this.off = left; }
  body(b: Float64Array, o: number, g: Genome, lift: number) { this.lift = lift; pose(b, o, g, this.pen); }
  /** Draws what was added. The picture is `w` by `h` pixels, `scale` pixels to a metre, with the ground `line` pixels down. */
  draw(w: number, h: number, scale: number, line: number, tone: string): HTMLCanvasElement | null {
    const gl = this.gl; if (!gl || !this.n || gl.isContextLost()) return null; if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(this.place.view!, 0, -(h - line) / scale, w / scale, 1 / scale); gl.uniform1f(this.place.ratio!, h / scale); gl.uniform1f(this.place.px!, 1 / scale); const n = (i: number) => parseInt(tone.slice(i, i + 2), 16) / 255; gl.uniform3f(this.place.tone!, n(1), n(3), n(5));
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * 6), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); return this.canvas;
  }
}
