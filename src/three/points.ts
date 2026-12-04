// Decoding the dot buffers written by tools/build_heart_points.py.
// Each file: gzip of planar fields. Positions are int16 deltas along a Morton curve, wrapped
// to 16 bits and zig-zagged, stored as [low bytes | high bytes]; normals and fibres are int8
// octahedral pairs; label is uint8 (bits 0-4 region, bit 7 the cavity side of a wall).

export interface Manifest {
  frame: { centreMm: number[]; mmPerUnit: number };
  surface: { levels: { file: string; count: number; first: number; bytes: number }[]; label: { regions: Record<string, { tag: number; name: string }> } };
  wall: { files: { file: string; count: number; first: number }[]; count: number; phoneCount: number };
  occluder: { file: string; verts: number; tris: number };
  anatomy: { apex: number[]; base: number[]; axis: number[]; lengthMm: number; lv: number[]; rv: number[]; la: number[]; ra: number[] };
  helix: { rho: number[]; deg: (number | null)[] };
}

import { heartBase } from '../scripts/capture';
const BASE = heartBase();

async function inflate(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const b = new Uint8Array(buf);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;            // already inflated by a proxy on the way
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

export async function fetchBytes(file: string, signal?: AbortSignal, base = BASE, onBytes?: (received: number) => void): Promise<Uint8Array> {
  const res = await fetch(base + file, { signal });
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  if (!onBytes || !res.body) return new Uint8Array(await inflate(await res.arrayBuffer()));
  // read it as it arrives, so a loader can count what has come in
  const reader = res.body.getReader(), parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length; onBytes(n);
  }
  const all = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  return new Uint8Array(await inflate(all.buffer));
}

function positions(raw: Uint8Array, n: number, out: Float32Array, offset: number) {
  for (let k = 0; k < 3; k++) {
    const lo = 2 * n * k, hi = lo + n;
    let q = 0;
    for (let i = 0; i < n; i++) {
      const z = raw[lo + i] | (raw[hi + i] << 8);
      const d = (z >>> 1) ^ -(z & 1);
      q = ((q + d + 32768) & 0xffff) - 32768;
      out[(offset + i) * 3 + k] = q / 32767;
    }
  }
}

function octDecode(x: number, y: number, out: Float32Array, i: number) {
  let vx = x / 127, vy = y / 127;
  const vz = 1 - Math.abs(vx) - Math.abs(vy);
  if (vz < 0) {
    const ox = vx;
    vx = (1 - Math.abs(vy)) * (ox >= 0 ? 1 : -1);
    vy = (1 - Math.abs(ox)) * (vy >= 0 ? 1 : -1);
  }
  const l = Math.hypot(vx, vy, vz) || 1;
  out[i * 3] = vx / l; out[i * 3 + 1] = vy / l; out[i * 3 + 2] = vz / l;
}

export interface Dots { pos: Float32Array; nrm: Float32Array; kind: Float32Array; count: number }

/** Decode one surface level into arrays at `offset` (levels are nested prefixes). */
export function decodeSurface(raw: Uint8Array, n: number, dots: Dots, offset: number, regionTags: Record<string, { tag: number }>) {
  positions(raw, n, dots.pos, offset);
  const i8 = new Int8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  const base = 6 * n;
  for (let i = 0; i < n; i++) octDecode(i8[base + i], i8[base + n + i], dots.nrm, offset + i);
  const lab = base + 4 * n;
  for (let i = 0; i < n; i++) {
    const l = raw[lab + i], tag = regionTags[String(l & 31)]?.tag ?? 0;
    // kind: 0 ventricle wall, 1 atrium, 2 vessel or valve plane; second component: cavity side
    const kind = tag === 1 || tag === 2 ? 0 : tag === 3 || tag === 4 ? 1 : 2;
    dots.kind[(offset + i) * 2] = kind;
    dots.kind[(offset + i) * 2 + 1] = l & 128 ? 1 : 0;
  }
}

export interface Wall { pos: Float32Array; tan: Float32Array; rho: Float32Array; count: number }

/** Decode one file of wall trails (fibres scene): positions, the fibre tangent, depth rho
 *  (0 inside, 1 outside). `flip` orients each tangent so that all trails flow the same way. */
export function decodeWall(raw: Uint8Array, n: number, w: Wall, offset: number, flip: [number, number, number]) {
  positions(raw, n, w.pos, offset);
  const i8 = new Int8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  const base = 6 * n;
  for (let i = 0; i < n; i++) {
    const j = offset + i;
    octDecode(i8[base + i], i8[base + n + i], w.tan, j);
    if (w.tan[j * 3] * flip[0] + w.tan[j * 3 + 1] * flip[1] + w.tan[j * 3 + 2] * flip[2] < 0) {
      w.tan[j * 3] *= -1; w.tan[j * 3 + 1] *= -1; w.tan[j * 3 + 2] *= -1;
    }
  }
  const r = base + 2 * n;
  for (let i = 0; i < n; i++) w.rho[offset + i] = raw[r + i] / 255;
}

/** The MRI's material points (motion scene, see tools/build_scenes.py): rest positions in image
 *  pixels, and a texture's worth of (dx, dy, brightness) per dot (rows) and frame (columns). */
export function decodeMotion(raw: Uint8Array, N: number, F: number) {
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const i8 = new Int8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  const rest = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    rest[i * 2] = dv.getUint16(i * 2, true) / 8;
    rest[i * 2 + 1] = dv.getUint16(2 * N + i * 2, true) / 8;
  }
  const tex = new Float32Array(F * N * 4);
  const ax = new Int32Array(N), ay = new Int32Array(N), al = new Int32Array(N);
  const wrap = (v: number) => ((v + 128) & 255) - 128;
  let o = 4 * N;
  for (let k = 0; k < F; k++) {
    for (let i = 0; i < N; i++) {
      ax[i] = wrap(ax[i] + i8[o + i]);
      ay[i] = wrap(ay[i] + i8[o + N + i]);
      al[i] = wrap(al[i] + i8[o + 2 * N + i]);
      const t = (i * F + k) * 4;
      tex[t] = ax[i] / 2; tex[t + 1] = ay[i] / 2; tex[t + 2] = (al[i] & 255) / 255; tex[t + 3] = 1;
    }
    o += 3 * N;
  }
  return { rest, tex };
}

/** The occluder mesh: u32 nV, u32 nT, i16 x nV*3, u16 x nT*3. */
export function decodeOccluder(raw: Uint8Array) {
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const nV = dv.getUint32(0, true), nT = dv.getUint32(4, true);
  const pos = new Float32Array(nV * 3);
  for (let i = 0; i < nV * 3; i++) pos[i] = dv.getInt16(8 + i * 2, true) / 32767;
  const idx = new Uint16Array(nT * 3);
  const o = 8 + nV * 6;
  for (let i = 0; i < nT * 3; i++) idx[i] = dv.getUint16(o + i * 2, true);
  return { pos, idx };
}
