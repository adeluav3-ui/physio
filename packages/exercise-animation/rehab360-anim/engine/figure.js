// The human figure, built in code (no model file).
//
// The trunk, arms and legs are continuous "skinned" surfaces: each is a tube of rings
// sculpted in the neutral standing pose, and every ring follows one or two skeleton
// segments. Near a joint the rings blend between the two segments, so skin and clothing
// bend smoothly instead of showing separate parts. Head, hands and feet are rigid pieces.
//
//   const figure = createFigure(THREE);
//   scene.add(figure.group);
//   figure.update(solved);        // solved = solve(pose, pins) from skeleton.js
//   figure.setSkin('#8d5a3b');

import { BODY, solve, neutralPose, HEAD_MESH, segScale, bodyOf } from './skeleton.js';
import { createHead, headPoint } from './face.js';
import { qrot, qmul, qFromTo, add as vadd, sub as vsub, scale as vscale, dot as vdot, cross as vcross, norm as vnorm } from './math.js';

export const SKIN_TONES = [
  { name: 'Light', hex: '#f0c8a4' },
  { name: 'Light tan', hex: '#d9a47a' },
  { name: 'Tan', hex: '#b97d52' },
  { name: 'Brown', hex: '#8d5a3b' },
  { name: 'Deep brown', hex: '#6a4128' },
  { name: 'Dark brown', hex: '#4a2c1b' },
  { name: 'Very dark brown', hex: '#33201a' },
];
export const DEFAULT_SKIN = '#8d5a3b';

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

// Rigid tube through elliptical rings (used for feet and palms).
//   axis 'y': ring in XZ (a along X, b along Z).  axis 'z': ring in XY (a along X, b along Y).
function loft(THREE, rings, { axis = 'y', seg = 22, caps = [true, true], step = 0 } = {}) {
  // Optional extra rings every 'step' metres along the tube (smooth Catmull-Rom between the given rings), so that
  // painted detail such as skin creases has vertices to land on.
  if (step) {
    const F = ['t', 'a', 'b', 'ca', 'cb'], R = rings.map((r) => ({ ca: 0, cb: 0, ...r })), out = [];
    for (let j = 0; j < R.length - 1; j++) {
      const p0 = R[Math.max(0, j - 1)], p1 = R[j], p2 = R[j + 1], p3 = R[Math.min(R.length - 1, j + 2)];
      const n = Math.max(1, Math.ceil(Math.abs(p2.t - p1.t) / step));
      for (let k = 0; k < n; k++) {
        const u = k / n, r = {};
        for (const f of F) r[f] = 0.5 * (2 * p1[f] + (-p0[f] + p2[f]) * u + (2 * p0[f] - 5 * p1[f] + 4 * p2[f] - p3[f]) * u * u + (-p0[f] + 3 * p1[f] - 3 * p2[f] + p3[f]) * u * u * u);
        out.push(r);
      }
    }
    out.push(R[R.length - 1]);
    rings = out;
  }
  const dir = Math.sign(rings[rings.length - 1].t - rings[0].t) || 1;
  const dome = (r, sign) => {
    const h = Math.min(r.a, r.b) * 0.85;
    // A rounded end: rings on a quarter circle, finer near the tip so there is no visible step or point.
    return [14, 28, 42, 55, 67, 77, 85, 90].map((deg) => {
      const th = deg * Math.PI / 180, k = Math.sin(th), sc = Math.max(0.02, Math.cos(th));
      return { ...r, t: r.t + sign * dir * h * k, a: r.a * sc, b: r.b * sc };
    });
  };
  const rs = [...(caps[0] ? dome(rings[0], -1).reverse() : []), ...rings, ...(caps[1] ? dome(rings[rings.length - 1], 1) : [])].map((r) => ({ ca: 0, cb: 0, ...r }));
  const pos = [], idx = [];
  for (const r of rs) {
    for (let i = 0; i < seg; i++) {
      const ph = (i / seg) * Math.PI * 2;
      const u = r.ca + r.a * Math.cos(ph), v = r.cb + r.b * Math.sin(ph);
      if (axis === 'y') pos.push(u, r.t, v); else pos.push(u, v, r.t);
    }
  }
  for (let j = 0; j < rs.length - 1; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = a + seg, d = b + seg;
      idx.push(a, c, b, b, c, d);
    }
  }
  fixWinding(pos, idx);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Flip triangles if needed so they face outward (signed volume must be positive).
function fixWinding(pos, idx) {
  let cx = 0, cy = 0, cz = 0;
  const n = pos.length / 3;
  for (let i = 0; i < n; i++) { cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2]; }
  cx /= n; cy /= n; cz /= n;
  let vol = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ax = pos[a] - cx, ay = pos[a + 1] - cy, az = pos[a + 2] - cz;
    const bx = pos[b] - cx, by = pos[b + 1] - cy, bz = pos[b + 2] - cz;
    const dx = pos[c] - cx, dy = pos[c + 1] - cy, dz = pos[c + 2] - cz;
    vol += ax * (by * dz - bz * dy) - ay * (bx * dz - bz * dx) + az * (bx * dy - by * dx);
  }
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
}

// Weights down a chain of segments: start on `top`, hand over to the next segment
// across each joint (y = joint height in the neutral pose, r = half the blend zone).
function chainWeights(y, top, joints) {
  const w = { [top]: 1 };
  let cur = top;
  for (const j of joints) {
    const t = smooth((j.y + j.r - y) / (2 * j.r));
    if (t > 0) { w[j.to] = (w[cur] || 0) * t; w[cur] = (w[cur] || 0) * (1 - t); }
    cur = j.to;
  }
  return w;
}

// Hand layout, in the hand's own frame (fingers point along -Y, thumb side is +Z, palm faces -X on the left hand).
const FINGERS = [[0.03, 0.036, 0.0092], [0.0105, 0.04, 0.0095], [-0.0095, 0.037, 0.009], [-0.029, 0.029, 0.008]]; // z offset, first bone length, radius
const PHALANX = [1, 0.62, 0.5];
// The knuckles sit on a curve across the hand: the middle finger's is lowest.
const knuckleDrop = (z) => 0.0065 * Math.max(0, 1 - ((z - 0.004) / 0.042) ** 2);
const THUMB = [0.044, 0.032, 0.026];
const TOUCH_BEND = { mcp: [0.5, 0.58, 0.66, 0.75], pip: [0.4, 0.45, 0.5, 0.55], dip: 0.35 };

// Sports kit, from the Rehab360 reference picture: royal navy shirt with light piping, matching shorts with a white side stripe.
const CLOTHES = { shirt: '#152060', shorts: '#152060', rib: '#111a52', piping: '#aeb8d4', stripe: '#eceef4', shoe: '#17225f', sole: '#f1f1ee', lace: '#f1f1ee' };

// Body shapes. Trunk rows: [y, half width, front depth, back depth, colour, depth centre, bumps].
// Limb rows: [y, outer half width, inner half width, front depth, back depth, colour, sideways shift, forward shift].
// Bumps: [cos centre, width, height, +1 front / -1 back] (pecs, bust, shoulder blades, glutes).
const PECS = [[0.42, 0.28, 0.006, 1], [-0.42, 0.28, 0.006, 1]];
const BLADES = [[0.5, 0.25, 0.005, -1], [-0.5, 0.25, 0.005, -1]];
const GLUTES = [[0.42, 0.3, 0.012, -1], [-0.42, 0.3, 0.012, -1]];
const BUST = [[0.44, 0.24, 0.018, 1], [-0.44, 0.24, 0.018, 1]];
const MALE = {
  trunk: [
    [1.585, 0.04, 0.034, 0.046, 'skin', -0.006], [1.56, 0.051, 0.045, 0.054, 'skin', -0.008], [1.525, 0.057, 0.052, 0.058, 'skin', -0.008],
    [1.495, 0.061, 0.054, 0.062, 'skin', -0.009], [1.476, 0.068, 0.056, 0.067, 'skin', -0.01], [1.47, 0.072, 0.057, 0.069, 'collar', -0.01],
    [1.462, 0.08, 0.059, 0.073, 'collar', -0.01], [1.459, 0.086, 0.06, 0.075, 'top', -0.01], [1.448, 0.116, 0.065, 0.083, 'top'],
    [1.436, 0.16, 0.074, 0.09, 'top', -0.008, BLADES], [1.422, 0.192, 0.084, 0.098, 'top', -0.008, BLADES], [1.402, 0.203, 0.094, 0.103, 'top', -0.008, BLADES],
    [1.38, 0.2, 0.103, 0.106, 'top', -0.008, BLADES], [1.355, 0.19, 0.111, 0.107, 'top', -0.008, [...PECS, ...BLADES]], [1.32, 0.182, 0.119, 0.107, 'top', -0.008, PECS], [1.28, 0.175, 0.118, 0.104, 'top', -0.008, PECS],
    [1.24, 0.166, 0.112, 0.1, 'top'], [1.2, 0.157, 0.105, 0.096, 'top'], [1.16, 0.149, 0.099, 0.092, 'top'], [1.12, 0.143, 0.096, 0.088, 'top'],
    [1.08, 0.141, 0.096, 0.086, 'top'], [1.04, 0.144, 0.098, 0.088, 'top'], [1.008, 0.151, 0.102, 0.093, 'top'], [0.998, 0.157, 0.106, 0.099, 'hem'],
    [0.993, 0.157, 0.106, 0.099, 'hem'], [0.99, 0.151, 0.1, 0.096, 'shorts'], [0.955, 0.162, 0.102, 0.108, 'shorts', -0.008, GLUTES],
    [0.915, 0.17, 0.1, 0.118, 'shorts', -0.008, GLUTES], [0.875, 0.168, 0.095, 0.122, 'shorts', -0.008, GLUTES], [0.845, 0.148, 0.085, 0.108, 'shorts'], [0.825, 0.09, 0.064, 0.074, 'shorts'],
  ],
  arm: [
    [1.418, 0.018, 0.018, 0.018, 0.018, 'top', -0.012], [1.412, 0.036, 0.034, 0.038, 0.04, 'top', -0.008], [1.4, 0.049, 0.046, 0.053, 0.055, 'top', -0.003],
    [1.385, 0.055, 0.051, 0.058, 0.06, 'top', 0.0], [1.362, 0.057, 0.052, 0.06, 0.061, 'top', 0.003], [1.326, 0.057, 0.052, 0.059, 0.06, 'top', 0.004],
    [1.298, 0.057, 0.053, 0.059, 0.06, 'top', 0.003], [1.292, 0.056, 0.052, 0.058, 0.059, 'hem', 0.003], [1.288, 0.0475, 0.043, 0.051, 0.05, 'skin', 0.002],
    [1.25, 0.047, 0.042, 0.054, 0.05, 'skin'], [1.2, 0.045, 0.04, 0.055, 0.047, 'skin'], [1.16, 0.042, 0.037, 0.049, 0.044, 'skin'],
    [1.12, 0.039, 0.035, 0.041, 0.042, 'skin'], [1.095, 0.04, 0.036, 0.037, 0.043, 'skin'], [1.07, 0.043, 0.038, 0.039, 0.044, 'skin'],
    [1.03, 0.044, 0.037, 0.043, 0.044, 'skin'], [0.98, 0.039, 0.033, 0.04, 0.039, 'skin'], [0.93, 0.032, 0.028, 0.034, 0.033, 'skin'],
    [0.88, 0.026, 0.023, 0.03, 0.029, 'skin'], [0.85, 0.022, 0.02, 0.028, 0.027, 'skin'], [0.83, 0.02, 0.019, 0.027, 0.026, 'skin'], [0.815, 0.019, 0.018, 0.027, 0.026, 'skin'],
  ],
  leg: [
    [0.985, 0.06, 0.05, 0.072, 0.082, 'shorts', 0.004], [0.95, 0.079, 0.07, 0.088, 0.1, 'shorts', 0.004], [0.912, 0.088, 0.078, 0.094, 0.108, 'shorts', 0.003],
    [0.87, 0.092, 0.082, 0.098, 0.106, 'shorts', 0.002], [0.82, 0.093, 0.085, 0.1, 0.098, 'shorts', 0.002], [0.76, 0.09, 0.083, 0.098, 0.092, 'shorts'],
    [0.7, 0.087, 0.081, 0.096, 0.088, 'shorts'], [0.66, 0.086, 0.08, 0.095, 0.087, 'shorts'], [0.652, 0.086, 0.081, 0.095, 0.087, 'hem'],
    [0.648, 0.072, 0.07, 0.08, 0.074, 'skin'], [0.6, 0.066, 0.068, 0.075, 0.066, 'skin'], [0.56, 0.058, 0.064, 0.068, 0.058, 'skin'],
    [0.53, 0.053, 0.058, 0.062, 0.053, 'skin'], [0.505, 0.05, 0.052, 0.06, 0.05, 'skin'], [0.48, 0.049, 0.049, 0.056, 0.05, 'skin'],
    [0.455, 0.048, 0.047, 0.05, 0.055, 'skin'], [0.42, 0.05, 0.049, 0.046, 0.064, 'skin'], [0.38, 0.052, 0.054, 0.046, 0.07, 'skin'],
    [0.34, 0.05, 0.052, 0.045, 0.066, 'skin'], [0.29, 0.043, 0.044, 0.042, 0.056, 'skin'], [0.23, 0.036, 0.035, 0.038, 0.044, 'skin'],
    [0.17, 0.031, 0.03, 0.034, 0.034, 'skin'], [0.13, 0.028, 0.028, 0.032, 0.028, 'skin'], [0.105, 0.027, 0.027, 0.032, 0.025, 'skin'],
    [0.085, 0.029, 0.029, 0.034, 0.026, 'skin'], [0.072, 0.03, 0.03, 0.038, 0.03, 'skin'], [0.06, 0.03, 0.03, 0.047, 0.034, 'skin'],
    [0.048, 0.029, 0.029, 0.056, 0.034, 'skin'], [0.036, 0.025, 0.025, 0.06, 0.03, 'skin'],
  ],
};
// The woman: narrower neck and shoulders, bust, narrower waist, wider hips, slimmer arms, fuller thighs.
const FEMALE = {
  trunk: [
    [1.585, 0.036, 0.031, 0.042, 'skin', -0.006], [1.56, 0.045, 0.041, 0.049, 'skin', -0.008], [1.525, 0.05, 0.047, 0.052, 'skin', -0.008],
    [1.495, 0.054, 0.049, 0.056, 'skin', -0.009], [1.476, 0.062, 0.051, 0.06, 'skin', -0.01], [1.47, 0.067, 0.052, 0.063, 'collar', -0.01],
    [1.462, 0.075, 0.054, 0.067, 'collar', -0.01], [1.459, 0.081, 0.055, 0.069, 'top', -0.01], [1.448, 0.11, 0.06, 0.077, 'top'],
    [1.436, 0.15, 0.068, 0.084, 'top', -0.008, BLADES], [1.422, 0.18, 0.076, 0.09, 'top', -0.008, BLADES], [1.402, 0.19, 0.086, 0.095, 'top', -0.008, BLADES],
    [1.38, 0.186, 0.094, 0.097, 'top', -0.008, BLADES],
    [1.355, 0.172, 0.104, 0.098, 'top', -0.008, BUST], [1.32, 0.168, 0.112, 0.097, 'top', -0.008, BUST], [1.285, 0.162, 0.108, 0.094, 'top', -0.008, BUST],
    [1.25, 0.152, 0.094, 0.09, 'top'], [1.21, 0.142, 0.09, 0.086, 'top'], [1.17, 0.133, 0.087, 0.082, 'top'], [1.13, 0.127, 0.085, 0.08, 'top'],
    [1.09, 0.127, 0.086, 0.081, 'top'], [1.05, 0.134, 0.09, 0.085, 'top'], [1.015, 0.146, 0.095, 0.094, 'top'], [1.002, 0.154, 0.099, 0.101, 'hem'],
    [0.996, 0.154, 0.099, 0.101, 'hem'], [0.992, 0.149, 0.095, 0.098, 'shorts'], [0.955, 0.168, 0.098, 0.115, 'shorts', -0.008, GLUTES],
    [0.915, 0.176, 0.097, 0.124, 'shorts', -0.008, GLUTES], [0.875, 0.172, 0.093, 0.126, 'shorts', -0.008, GLUTES], [0.845, 0.15, 0.084, 0.11, 'shorts'], [0.825, 0.09, 0.064, 0.074, 'shorts'],
  ],
  arm: [
    [1.418, 0.017, 0.017, 0.017, 0.017, 'top', -0.012], [1.412, 0.033, 0.031, 0.035, 0.037, 'top', -0.008], [1.4, 0.045, 0.042, 0.048, 0.05, 'top', -0.003],
    [1.385, 0.05, 0.047, 0.053, 0.055, 'top', 0.0], [1.362, 0.052, 0.048, 0.055, 0.056, 'top', 0.003], [1.326, 0.052, 0.048, 0.054, 0.055, 'top', 0.004],
    [1.298, 0.052, 0.049, 0.054, 0.055, 'top', 0.003], [1.292, 0.051, 0.048, 0.053, 0.054, 'hem', 0.003], [1.288, 0.0425, 0.039, 0.045, 0.046, 'skin', 0.002],
    [1.25, 0.042, 0.038, 0.046, 0.046, 'skin'], [1.2, 0.04, 0.036, 0.045, 0.044, 'skin'], [1.16, 0.037, 0.034, 0.041, 0.041, 'skin'],
    [1.12, 0.035, 0.032, 0.037, 0.039, 'skin'], [1.095, 0.036, 0.033, 0.034, 0.04, 'skin'], [1.07, 0.038, 0.034, 0.035, 0.04, 'skin'],
    [1.03, 0.038, 0.033, 0.038, 0.039, 'skin'], [0.98, 0.034, 0.03, 0.036, 0.035, 'skin'], [0.93, 0.029, 0.026, 0.031, 0.03, 'skin'],
    [0.88, 0.024, 0.021, 0.028, 0.027, 'skin'], [0.85, 0.021, 0.019, 0.026, 0.025, 'skin'], [0.83, 0.019, 0.018, 0.025, 0.024, 'skin'], [0.815, 0.018, 0.017, 0.025, 0.024, 'skin'],
  ],
  leg: [
    [0.985, 0.062, 0.05, 0.072, 0.086, 'shorts', 0.006], [0.95, 0.084, 0.072, 0.09, 0.106, 'shorts', 0.006], [0.912, 0.092, 0.08, 0.096, 0.112, 'shorts', 0.005],
    [0.87, 0.094, 0.083, 0.098, 0.108, 'shorts', 0.004], [0.82, 0.093, 0.085, 0.098, 0.098, 'shorts', 0.003], [0.76, 0.089, 0.083, 0.095, 0.09, 'shorts', 0.002],
    [0.7, 0.085, 0.08, 0.092, 0.086, 'shorts', 0.001], [0.66, 0.084, 0.079, 0.091, 0.085, 'shorts'], [0.652, 0.084, 0.08, 0.091, 0.085, 'hem'],
    [0.648, 0.07, 0.069, 0.076, 0.072, 'skin'], [0.6, 0.064, 0.066, 0.071, 0.065, 'skin'], [0.56, 0.057, 0.062, 0.064, 0.057, 'skin'],
    [0.53, 0.052, 0.056, 0.058, 0.052, 'skin'], [0.505, 0.049, 0.05, 0.056, 0.049, 'skin'], [0.48, 0.047, 0.047, 0.052, 0.048, 'skin'],
    [0.455, 0.046, 0.045, 0.047, 0.052, 'skin'], [0.42, 0.047, 0.046, 0.043, 0.06, 'skin'], [0.38, 0.048, 0.05, 0.043, 0.064, 'skin'],
    [0.34, 0.046, 0.048, 0.042, 0.06, 'skin'], [0.29, 0.04, 0.041, 0.039, 0.051, 'skin'], [0.23, 0.034, 0.033, 0.035, 0.041, 'skin'],
    [0.17, 0.029, 0.028, 0.032, 0.032, 'skin'], [0.13, 0.026, 0.026, 0.03, 0.026, 'skin'], [0.105, 0.025, 0.025, 0.03, 0.023, 'skin'],
    [0.085, 0.027, 0.027, 0.032, 0.024, 'skin'], [0.072, 0.028, 0.028, 0.036, 0.028, 'skin'], [0.06, 0.028, 0.028, 0.044, 0.032, 'skin'],
    [0.048, 0.027, 0.027, 0.053, 0.032, 'skin'], [0.036, 0.023, 0.023, 0.057, 0.028, 'skin'],
  ],
};

// The child's arm (slim), used for the baby too.
const CHILD_ARM = () => FEMALE.arm.map((r) => [r[0], r[1] * 0.98, r[2] * 0.98, r[3] * 0.98, r[4] * 0.98, ...r.slice(5)]);

// Soft creases for a baby's limbs: a shallow, wide dip applied to rows spaced finely enough that the crease
// is a smooth curve, not a ridge. folds: [y, width, depth].
function softFolds(rows, folds) {
  const out = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1], skin = a[5] === 'skin' && b[5] === 'skin', n = skin ? Math.max(1, Math.ceil((a[0] - b[0]) / 0.006)) : 1;
    // A smooth curve through the rows (Catmull-Rom), so there is no kink, and no visible band, at each row.
    const p0 = rows[i - 1] && rows[i - 1][5] === 'skin' ? rows[i - 1] : a, p3 = rows[i + 2] && rows[i + 2][5] === 'skin' ? rows[i + 2] : b;
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(a.map((v, j) => {
        if (typeof v !== 'number' || typeof b[j] !== 'number') return t < 0.5 ? v : b[j];
        if (!skin || j === 0 || typeof p0[j] !== 'number' || typeof p3[j] !== 'number') return v + (b[j] - v) * t;
        const q0 = p0[j], q3 = p3[j];
        return 0.5 * (2 * v + (-q0 + b[j]) * t + (2 * q0 - 5 * v + 4 * b[j] - q3) * t * t + (-q0 + 3 * v - 3 * b[j] + q3) * t * t * t);
      }));
    }
  }
  out.push(rows[rows.length - 1]);
  return out.map((r) => {
    if (r[5] !== 'skin') return r;
    const f = folds.reduce((acc, [y0, w, k]) => acc * (1 - k * Math.exp(-(((r[0] - y0) / w) ** 2))), 1);
    return r.map((v, j) => (j >= 1 && j <= 4 ? v * f : v));
  });
}

// The baby: built from the woman's tables (adult units; the skeleton then scales every segment to baby size).
// A round tummy, no adult chest, a bodysuit with a nappy under it (wider, fuller hips and bottom), the
// bodysuit's leg openings high on the thigh, and the soft skin folds of a baby at the wrists, elbows, thighs,
// knees and ankles.
function insertFolds(rows, folds) {
  // folds: [y, half width of the fold, how much narrower at its deepest]. Adds rows around each fold.
  const at = (y) => {
    let i = 0;
    while (i < rows.length - 2 && rows[i + 1][0] > y) i++;
    const a = rows[i], b = rows[i + 1], t = (a[0] - y) / (a[0] - b[0]);
    return a.map((v, j) => (typeof v === 'number' && typeof b[j] === 'number' ? v + (b[j] - v) * t : (t < 0.5 ? v : b[j])));
  };
  let out = rows.slice();
  for (const [y, hw, k] of folds) {
    const add = [-1, -0.5, 0, 0.5, 1].map((u) => {
      const r = at(y + u * hw), f = 1 - k * Math.exp(-((u / 0.42) ** 2));
      return r.map((v, j) => (j >= 1 && j <= 4 && typeof v === 'number' ? v * f : v));
    });
    out = out.filter((r) => Math.abs(r[0] - y) > hw * 1.05).concat(add);
  }
  return out.sort((a, b) => b[0] - a[0]);
}
const bell = (u) => Math.exp(-u * u);
const BABY = {
  trunk: FEMALE.trunk.map(([y, a, bf, bb, col, z, bumps]) => {
    const belly = bell((y - 1.12) / 0.11), nappy = bell((y - 0.91) / 0.06), chest = bell((y - 1.36) / 0.09);
    const c = col === 'shorts' || col === 'hem' ? 'top' : col;
    const bp = bumps === GLUTES ? [[0.42, 0.34, 0.008, -1], [-0.42, 0.34, 0.008, -1]] : bumps === BLADES ? null : bumps === BUST ? null : bumps;   // a small, soft bottom
    return [y, a * (1 - 0.1 * chest) + 0.006 * belly + 0.008 * nappy, bf * (1 - 0.12 * chest) + 0.02 * belly + 0.008 * nappy, bb * (1 - 0.06 * chest) + 0.004 * nappy, c, z, bp];
  }),
  arm: softFolds(CHILD_ARM(), [[0.862, 0.016, 0.05]]),
  // Legs: the bodysuit's leg openings at the top of the thigh, then smooth chubby thighs tapering to the knee and
  // a soft calf, with gentle creases at the knee and ankle. Rows: [y, outer, inner, front, back, colour].
  leg: softFolds([
    [0.985, 0.064, 0.052, 0.078, 0.092, 'top', 0.006], [0.95, 0.088, 0.075, 0.096, 0.112, 'top', 0.006], [0.938, 0.089, 0.077, 0.097, 0.11, 'hem', 0.005],
    [0.932, 0.087, 0.075, 0.095, 0.104, 'skin', 0.005], [0.88, 0.088, 0.078, 0.096, 0.099, 'skin', 0.004], [0.8, 0.085, 0.077, 0.093, 0.093, 'skin', 0.002],
    [0.72, 0.079, 0.074, 0.087, 0.085, 'skin', 0.001], [0.64, 0.071, 0.07, 0.078, 0.075, 'skin'], [0.57, 0.063, 0.064, 0.069, 0.066, 'skin'],
    [0.5, 0.058, 0.059, 0.063, 0.062, 'skin'], [0.42, 0.054, 0.054, 0.052, 0.066, 'skin'], [0.34, 0.05, 0.051, 0.047, 0.064, 'skin'],
    [0.26, 0.043, 0.043, 0.042, 0.052, 'skin'], [0.18, 0.036, 0.035, 0.037, 0.041, 'skin'], [0.13, 0.032, 0.031, 0.034, 0.034, 'skin'],
    ...FEMALE.leg.filter((r) => r[0] < 0.1).map(([y, a, ai, bf, bb, col, ...rest]) => [y, a * 1.12, ai * 1.12, bf * 1.1, bb * 1.12, col, ...rest]),
  ].map((r) => { const k = r[0] > 0.55 ? 0.96 : r[0] > 0.5 ? 0.96 - (0.55 - r[0]) * 0.8 : 0.92; return r.map((v, j) => (j >= 1 && j <= 4 ? v * k : v)); }),   // (thigh and shin are drawn at the same width scale)
  [[0.545, 0.024, 0.03], [0.112, 0.014, 0.06]]),
};

// The child (about 6 years): the woman's tables without the adult chest or hips, a slightly rounded tummy and
// slim limbs; no muscle shapes (the skeleton scales it to child size).
const CHILD = {
  trunk: FEMALE.trunk.map(([y, a, bf, bb, col, z, bumps]) => {
    const chest = bell((y - 1.33) / 0.07), hips = bell((y - 0.93) / 0.08), belly = bell((y - 1.1) / 0.09);
    const bp = bumps === BUST || bumps === BLADES ? null : bumps === GLUTES ? [[0.42, 0.34, 0.012, -1], [-0.42, 0.34, 0.012, -1]] : bumps;
    return [y, a * (1 - 0.05 * chest - 0.06 * hips) + 0.006 * belly, bf * (1 - 0.1 * chest) + 0.012 * belly, bb * (1 - 0.06 * hips), col, z, bp];
  }),
  arm: FEMALE.arm.map((r) => [r[0], r[1] * 0.94, r[2] * 0.94, r[3] * 0.94, r[4] * 0.94, ...r.slice(5)]),
  leg: FEMALE.leg.map(([y, a, ai, bf, bb, ...rest]) => [y, a * 0.95, ai * 0.95, bf * 0.95, bb * 0.95, ...rest]),
};

// Muscles shaped into the arms and legs: [height, spread up/down, cos position (+1 outer side, -1 inner side),
// spread around, how far it stands out, +1 front / -1 back / 0 all round]. The woman uses 55 % of these heights.
const ARM_MUSCLES = [
  [1.355, 0.035, 1, 0.5, 0.008, 0],          // deltoid, side
  [1.36, 0.03, 0.3, 0.4, 0.006, 1],           // deltoid, front
  [1.19, 0.048, -0.05, 0.42, 0.012, 1],       // biceps
  [1.225, 0.055, 0.3, 0.5, 0.01, -1],         // triceps, outer head
  [1.205, 0.045, -0.35, 0.4, 0.006, -1],      // triceps, inner head
  [1.04, 0.038, 0.6, 0.4, 0.009, 1],          // forearm, thumb side (brachioradialis)
  [1.03, 0.04, -0.5, 0.42, 0.007, 1],         // forearm flexors
  [1.02, 0.045, 0.45, 0.4, 0.005, -1],        // forearm extensors
  [0.845, 0.012, 0.9, 0.3, 0.0012, 0],         // wrist bone, little-finger side
];
const LEG_MUSCLES = [
  [0.545, 0.028, -0.6, 0.4, 0.011, 1],        // inner thigh above the knee (vastus medialis)
  [0.6, 0.045, 0.75, 0.45, 0.007, 0],         // outer thigh (vastus lateralis)
  [0.62, 0.05, 0.05, 0.38, 0.006, 1],         // front of thigh (rectus femoris)
  [0.6, 0.05, -0.2, 0.45, 0.005, -1],         // hamstrings, inner
  [0.6, 0.05, 0.4, 0.4, 0.005, -1],           // hamstrings, outer
  [0.372, 0.042, -0.42, 0.42, 0.013, -1],     // calf, inner head
  [0.392, 0.038, 0.48, 0.4, 0.01, -1],        // calf, outer head
  [0.36, 0.06, 0.4, 0.32, 0.005, 1],          // shin muscle (tibialis anterior)
  [0.09, 0.011, -0.95, 0.28, 0.0062, 0, 1],   // inner ankle bone (higher)
  [0.078, 0.011, 0.95, 0.28, 0.0058, 0, 1],   // outer ankle bone (lower)
];
const muscleBumps = (list, y, m, k) => list
  .map(([y0, sy, cc, w, h, side, bone]) => [cc * m, w, h * (bone ? 1 : k) * Math.exp(-(((y - y0) / sy) ** 2)), side])
  .filter((b) => b[2] > 2e-5);

export function createFigure(THREE, { skin = DEFAULT_SKIN, top: topIn, shorts: shortsIn, hair = '#17110f', shirtText = 'Rehab360', build = 'male', shoes = true } = {}) {
  const kit = build === 'baby' ? { ...CLOTHES, rib: '#1a46c4' } : build === 'child' ? { ...CLOTHES, rib: '#1a46c4', shoe: '#f5f5f2', sole: '#e4e4e0', lace: '#ffffff' } : CLOTHES;
  // Children wear a lighter Rehab360 blue top so they stand apart from the navy caregiver.
  const kidBuild = build === 'child' || build === 'baby';
  // The baby wears a soft pale-blue bodysuit (one piece, so the 'shorts' colour is the same).
  const ROYAL = '#1d4fd8';
  const top = topIn || (kidBuild ? ROYAL : CLOTHES.shirt), shorts = shortsIn || (kidBuild ? ROYAL : CLOTHES.shorts);
  const palette = {
    skin: new THREE.Color(skin), top: new THREE.Color(top), shorts: new THREE.Color(shorts), collar: new THREE.Color(kit.rib),
    hem: new THREE.Color(kit.rib), piping: new THREE.Color(kit.piping), stripe: new THREE.Color(kit.stripe), hair: new THREE.Color(hair),
  };
  const female = build === 'female';
  // Children ("child" about 6 years, "baby" about 6 to 9 months) reuse the adult sculpt, drawn with every
  // segment scaled to the child's proportions (see BODY_SCALES in skeleton.js).
  const kid = build === 'child' || build === 'baby';
  const bodyName = bodyOf(build);
  const SKIN_LOOK = build === 'baby'
    ? { envMapIntensity: 0.45, roughness: 0.58, metalness: 0, sheen: 0.55, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffc4ad'), clearcoat: 0, clearcoatRoughness: 1 }   // baby: soft, even, satin skin
    : { envMapIntensity: 0.55, roughness: 0.5, metalness: 0, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb59c'), clearcoat: 0.06, clearcoatRoughness: 0.55 };
  const M = {
    body: new THREE.MeshPhysicalMaterial({ vertexColors: true, ...SKIN_LOOK }),
    cloth: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, sheen: 0.45, sheenRoughness: 0.8, sheenColor: new THREE.Color('#6f7fb8') }),
    braid: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color('#5a4a44') }),
    skin: new THREE.MeshPhysicalMaterial({ color: skin, ...SKIN_LOOK }),
    // Hands and feet: vertex colours, so the palms and soles can be lighter than the backs.
    extremity: new THREE.MeshPhysicalMaterial({ vertexColors: true, ...SKIN_LOOK }),
    nail: new THREE.MeshPhysicalMaterial({ color: '#c89a8a', roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.5 }),
    lips: new THREE.MeshPhysicalMaterial({ color: skin, roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    hair: new THREE.MeshStandardMaterial({ color: hair, roughness: 1, metalness: 0 }),
    dark: new THREE.MeshStandardMaterial({ color: '#15100e', roughness: 0.4, metalness: 0 }),
    white: new THREE.MeshStandardMaterial({ color: '#f3efe9', roughness: 0.4, metalness: 0 }),
    sole: new THREE.MeshStandardMaterial({ color: kit.sole, roughness: 0.7, metalness: 0 }),
    sock: new THREE.MeshPhysicalMaterial({ color: '#f4f4f2', roughness: 0.95, metalness: 0, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color('#ffffff') }),
    accent: new THREE.MeshStandardMaterial({ color: '#1d4fd8', roughness: 0.6, metalness: 0 }),
    shoe: new THREE.MeshPhysicalMaterial({ color: kit.shoe, roughness: 0.62, metalness: 0, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#5c6aa0') }),
    lace: new THREE.MeshStandardMaterial({ color: kit.lace, roughness: 0.8, metalness: 0 }),
    watch: new THREE.MeshPhysicalMaterial({ color: '#141414', roughness: 0.55, metalness: 0, clearcoat: 0.3 }),
    screen: new THREE.MeshPhysicalMaterial({ color: '#050608', roughness: 0.1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 }),
  };
  const group = new THREE.Group();
  let headRig = null;
  const parts = {};   // rigid pieces, one group per skeleton segment
  const skins = [];   // skinned tubes

  // Neutral standing pose: where every segment sits when the tubes are sculpted.
  const bind = solve(neutralPose(), [], 'adult').seg;   // the sculpt is always in adult units
  const boneNames = [...Object.keys(bind), 'forearmNTL', 'forearmNTR'];
  const boneIndex = Object.fromEntries(boneNames.map((n, i) => [n, i]));
  const bindP = (n) => bind[n.replace('NT', '')].p;

  // ---- Skinned surfaces --------------------------------------------------------------------
  // A ring: { y, x, z, a (half width, outer side), ai (inner side), bf (front depth), bb (back depth),
  //           m (+1 left / -1 right, decides which side is "outer"), bumps: [[cos centre, width, height, +1 front / -1 back]],
  //           col (colour key), w (bone weights) }
  function ringPoint(r, ph, lift = 0) {
    const c = Math.cos(ph), s = Math.sin(ph);
    const half = (r.ai !== undefined && (r.m || 1) * c < 0) ? r.ai : r.a;
    let x = half * c, z = (s >= 0 ? r.bf : r.bb) * s;
    let extra = lift;
    if (r.bumps) for (const [cc, w, h, side] of r.bumps) extra += h * Math.exp(-(((c - cc) / w) ** 2)) * (side === 0 ? 1 : Math.max(0, side * s));
    if (extra) {
      const l = Math.hypot(x, z) || 1;
      x += (x / l) * extra; z += (z / l) * extra;
    }
    return [r.x + x, r.y, r.z + z];
  }
  // Register a skinned mesh: positions, per-vertex ring (for weights and colour), triangles.
  function skinMesh(points, rings, idx, { split = true, material = null } = {}) {
    const V = points.length, K = 4;
    const pos = new Float32Array(V * 3), col = new Float32Array(V * 3);
    const bi = new Int16Array(V * K), bw = new Float32Array(V * K), off = new Float32Array(V * K * 3);
    const keys = new Array(V), belly = new Float32Array(V);
    let hasBelly = false;
    points.forEach(([p, r, bel], v) => {
      pos.set(p, v * 3);
      keys[v] = r.col;
      if (bel) { belly[v] = bel; hasBelly = true; }
      const entries = Object.entries(r.w).filter(([, w]) => w > 1e-4).sort((a2, b2) => b2[1] - a2[1]).slice(0, K);
      const total = entries.reduce((t, e) => t + e[1], 0);
      entries.forEach(([name, w], k) => {
        const b = bindP(name);
        bi[v * K + k] = boneIndex[name];
        bw[v * K + k] = w / total;
        off.set([p[0] - b[0], p[1] - b[1], p[2] - b[2]], (v * K + k) * 3);
      });
    });
    fixWinding(Array.from(pos), idx);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // Skin triangles and clothing triangles get different materials.
    if (split) {
      const skinT = [], clothT = [];
      for (let i = 0; i < idx.length; i += 3) {
        const isSkin = keys[idx[i]] === 'skin' && keys[idx[i + 1]] === 'skin' && keys[idx[i + 2]] === 'skin';
        (isSkin ? skinT : clothT).push(idx[i], idx[i + 1], idx[i + 2]);
      }
      g.setIndex([...skinT, ...clothT]);
      g.addGroup(0, skinT.length, 0);
      g.addGroup(skinT.length, clothT.length, 1);
    } else g.setIndex(idx);
    const mesh = new THREE.Mesh(g, split ? [M.body, M.cloth] : (material || M.cloth));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    skins.push({ g, pos, col, bi, bw, off, keys, V, K, belly: hasBelly ? belly : null, ry: Float32Array.from(points.map(([p]) => p[1])) });
    return mesh;
  }
  function skinTube(rings, seg = 30, opts = {}) {
    const points = [];
    rings.forEach((r) => {
      for (let i = 0; i < seg; i++) {
        const ph = (i / seg) * Math.PI * 2, p = ringPoint(r, ph);
        const rv = opts.vertexWeights ? { ...r, w: opts.vertexWeights(p, r.w) } : r;
        points.push([p, rv, (r.belly || 0) * Math.max(0, Math.sin(ph))]);
      }
    });
    const first = rings[0], last = rings[rings.length - 1];
    points.push([[first.x, first.y, first.z], first], [[last.x, last.y, last.z], last]);
    const V = points.length, idx = [];
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < seg; i++) {
        const a2 = j * seg + i, b2 = j * seg + ((i + 1) % seg), c = a2 + seg, d = b2 + seg;
        idx.push(a2, c, b2, b2, c, d);
      }
    }
    for (let i = 0; i < seg; i++) {
      idx.push(V - 2, i, (i + 1) % seg);
      const s0 = (rings.length - 1) * seg;
      idx.push(V - 1, s0 + ((i + 1) % seg), s0 + i);
    }
    return skinMesh(points, rings, idx, opts);
  }
  // A thin ribbon lying on a tube (piping, stripes). phaseAt(ring) gives where it runs round the ring.
  function skinStrip(rings, phaseAt, halfWidth, col, lift = 0.0012) {
    const points = [], idx = [];
    const use = rings.filter((r) => phaseAt(r) !== null);
    use.forEach((r, j) => {
      const ph = phaseAt(r), radius = Math.max(0.02, Math.hypot(r.a, (r.bf + r.bb) / 2));
      const dph = halfWidth / radius, rr = { ...r, col };
      points.push([ringPoint(r, ph - dph, lift), rr], [ringPoint(r, ph + dph, lift), rr]);
      if (j) { const a2 = (j - 1) * 2; idx.push(a2, a2 + 2, a2 + 1, a2 + 1, a2 + 2, a2 + 3); }
    });
    if (use.length < 2) return null;
    // Make the ribbon face outward.
    const cx = use[0].x, cz = use[0].z, p0 = points[0][0], p1 = points[1][0], p2 = points[2][0];
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx;
    const out = (p0[0] - cx) * nx + (p0[2] - cz) * nz;
    if (out < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    const g = new THREE.BufferGeometry();
    const mesh = skinMesh(points, use, idx, { split: false });
    mesh.castShadow = false;
    return mesh;
  }
  const ring = (y, x, z, a, bf, bb, col, w, extra) => ({ y, x, z, a, bf, bb, col, w, ...extra });

  // Joint heights in the neutral pose.
  const Y = {
    hip: bind.thighL.p[1], knee: bind.shankL.p[1], ankle: bind.footL.p[1],
    l1: bind.lumbar1.p[1], l2: bind.lumbar2.p[1], t1: bind.thorax1.p[1], t2: bind.thorax2.p[1],
    neck: bind.neck.p[1], head: bind.head.p[1],
    shoulder: bind.upperArmL.p[1], elbow: bind.forearmL.p[1], wrist: bind.handL.p[1],
  };
  const SHAPE = build === 'baby' ? BABY : build === 'child' ? CHILD : female ? FEMALE : MALE;

  // ---- Trunk and neck: one surface from under the jaw to the crotch ----
  let trunkRings;
  {
    const w = (y) => chainWeights(y, 'head', [
      { y: Y.head + 0.035, r: 0.025, to: 'neck' }, { y: Y.neck + 0.01, r: 0.035, to: 'thorax2' }, { y: Y.t2, r: 0.045, to: 'thorax1' },
      { y: Y.t1, r: 0.04, to: 'lumbar2' }, { y: Y.l2, r: 0.04, to: 'lumbar1' }, { y: Y.l1, r: 0.035, to: 'pelvis' },
    ]);
    const neckBumps = (y) => { const h = 0.0032 * (female ? 0.6 : 1) * Math.exp(-(((y - 1.515) / 0.035) ** 2)); return h > 2e-5 ? [[0.42, 0.3, h, 1], [-0.42, 0.3, h, 1]] : null; };
    trunkRings = SHAPE.trunk.map(([y, a, bf, bb, col, z, bumps]) =>
      ({ ...ring(y, 0, z ?? -0.008, a, bf, bb, col, w(y)), bumps: col === 'skin' ? neckBumps(y) : bumps, belly: Math.exp(-(((y - 1.1) / 0.08) ** 2)) }));
    // Near the shoulders the trunk surface is pulled along by the upper arm, so raising an arm lifts the shoulder.
    const shoulderPull = (p, w) => {
      const s2 = p[0] > 0 ? 'L' : 'R';
      const k = smooth((Math.abs(p[0]) - 0.12) / 0.07) * smooth((p[1] - 1.325) / 0.05) * smooth((1.47 - p[1]) / 0.02) * 0.85;
      if (k <= 0) return w;
      const out = {};
      for (const n in w) out[n] = w[n] * (1 - k);
      out['upperArm' + s2] = (out['upperArm' + s2] || 0) + k;
      return out;
    };
    skinTube(trunkRings, 56, { vertexWeights: shoulderPull });
    // Piping: down each side seam, and from the collar over the front of each shoulder.
    for (const m of kid ? [] : [1, -1]) {   // children's clothes have no piping
      const at = (ph) => (m > 0 ? ph : Math.PI - ph);
      skinStrip(trunkRings, (r) => (r.col === 'top' && r.y < 1.33 ? at(0) : null), 0.0018, 'piping');
      skinStrip(trunkRings, (r) => (r.col === 'top' && r.y > 1.395 && r.y < 1.462 ? at(0.3 + 0.85 * smooth((r.y - 1.4) / 0.062)) : null), 0.0016, 'piping');
      skinStrip(trunkRings, (r) => (r.col === 'shorts' && r.y > 0.9 ? at(0) : null), 0.0032, 'stripe');
    }
  }

  // ---- Arms and legs ----
  for (const s of ['L', 'R']) {
    const m = s === 'L' ? 1 : -1;

    // Arm: deltoid cap and sleeve, upper arm, elbow, forearm (twist spread along it), wrist.
    const sx = bind['upperArm' + s].p[0], sz = bind['upperArm' + s].p[2];
    const armW = (y) => {
      const w = chainWeights(y, 'upperArm' + s, [{ y: Y.elbow, r: 0.04, to: 'forearmNT' + s }]);
      const fore = w['forearmNT' + s] || 0;
      if (fore) {
        const twist = Math.max(0, Math.min(1, (Y.elbow - y) / BODY.forearm));
        w['forearmNT' + s] = fore * (1 - twist);
        w['forearm' + s] = fore * twist;
      }
      const hand = smooth((Y.wrist + 0.016 - y) / 0.034);
      if (hand > 0) { for (const k in w) w[k] *= 1 - hand; w['hand' + s] = hand; }
      return w;
    };
    const mk = female ? 0.55 : build === 'baby' ? 0 : kid ? 0.1 : 1;   // children: almost no visible muscle definition
    // More rings than the table, so the muscle shapes have room to show; widths are interpolated between table rows.
    // Widths follow a smooth curve through the table rows (Catmull-Rom within a run of rows of the same colour;
    // straight across a change of colour such as a hem), so the surface has no band at each row.
    const fine = (rows, step) => {
      const out = [];
      for (let i = 0; i < rows.length - 1; i++) {
        const a = rows[i], b = rows[i + 1], n = Math.max(1, Math.ceil((a[0] - b[0]) / step));
        const same = (r) => r && r[5] === a[5] && a[5] === b[5];
        const p0 = same(rows[i - 1]) ? rows[i - 1] : a, p3 = same(rows[i + 2]) ? rows[i + 2] : b;
        for (let k = 0; k < n; k++) {
          const t = k / n, cr = a[5] === b[5];
          out.push(a.map((v, j) => {
            if (typeof v !== 'number' || typeof b[j] !== 'number') return t < 0.5 ? v : b[j];
            if (!cr || j === 0 || typeof p0[j] !== 'number' || typeof p3[j] !== 'number') return v + (b[j] - v) * t;
            const q0 = p0[j], q3 = p3[j];
            return 0.5 * (2 * v + (-q0 + b[j]) * t + (2 * q0 - 5 * v + 4 * b[j] - q3) * t * t + (-q0 + 3 * v - 3 * b[j] + q3) * t * t * t);
          }));
        }
      }
      out.push(rows[rows.length - 1]);
      return out;
    };
    const armRings = fine(SHAPE.arm, 0.012).map(([y, a, ai, bf, bb, col, dx = 0, dz = 0]) =>
      ({ ...ring(y, sx + m * dx, sz + dz, a, bf, bb, col, armW(y)), ai, m, bumps: col === 'skin' ? muscleBumps(ARM_MUSCLES, y, m, mk) : null }));
    skinTube(armRings, 36);

    // Leg: hip and shorts, thigh, knee, calf, ankle.
    const hx = bind['thigh' + s].p[0];
    const legW = (y) => chainWeights(y, 'pelvis', [
      { y: Y.hip, r: 0.035, to: 'thigh' + s }, { y: Y.knee, r: 0.045, to: 'shank' + s }, { y: Y.ankle, r: 0.012, to: 'foot' + s },
    ]);
    const legRings = fine(SHAPE.leg, 0.012).map(([y, a, ai, bf, bb, col, dx = 0, dz = 0]) =>
      ({ ...ring(y, hx + m * dx, dz, a, bf, bb, col, legW(y)), ai, m, bumps: col === 'skin' ? muscleBumps(LEG_MUSCLES, y, m, mk) : null }));
    skinTube(legRings, 40);
    // White stripe down the outside of each leg of the shorts.
    if (build !== 'baby') skinStrip(legRings, (r) => (r.col === 'shorts' || r.col === 'hem' ? (m > 0 ? 0 : Math.PI) : null), 0.0032, 'stripe');
  }

  // ---- The woman's braids: from the back of the head, down over the upper back ----
  // Each braid follows the head at its root and the upper back lower down, so it bends at the neck.
  if (female) {
    const hp = bind.head.p, bw = (y) => chainWeights(y, 'head', [{ y: 1.565, r: 0.02, to: 'neck' }, { y: 1.495, r: 0.03, to: 'thorax2' }, { y: 1.3, r: 0.05, to: 'thorax1' }]);
    const backZ = (y) => {   // a little behind the back of the shirt at height y
      const rows = SHAPE.trunk;
      let i = 0;
      while (i < rows.length - 2 && rows[i + 1][0] > y) i++;
      const [y0, , , b0, , z0 = -0.008] = rows[i], [y1, , , b1, , z1 = -0.008] = rows[i + 1];
      const t = (y - y0) / (y1 - y0);
      return (z0 + (z1 - z0) * t) - (b0 + (b1 - b0) * t);
    };
    const xs = [-0.04, -0.026, -0.013, 0, 0.013, 0.026, 0.04];
    xs.forEach((bx, k) => {
      const phi = -Math.PI / 2 + Math.asin(Math.max(-0.95, Math.min(0.95, bx / 0.06)));
      const root = headPoint('female', phi, 0.062);
      const rx = hp[0] + root[0], ry = hp[1] + root[1], rz = hp[2] + root[2] + 0.004;
      const end = 1.2 + 0.02 * Math.abs(k - 3);
      const rings = [];
      const n = 46;
      for (let j = 0; j <= n; j++) {
        const t = j / n, y = ry + (end - ry) * t;
        const toBack = smooth((ry - 0.025 - y) / 0.05);
        const z = rz + (Math.min(rz, backZ(y) - 0.009) - rz) * toBack - 0.004 * Math.sin(Math.PI * t);
        const x = rx + bx * 0.35 * smooth(t / 0.5) + 0.0016 * Math.sin(j * 1.9);
        const r = 0.0062 * (1 - 0.35 * t) * (0.86 + 0.14 * Math.abs(Math.cos(j * 1.9)));
        rings.push({ y, x, z, a: r, bf: r, bb: r, col: 'hair', w: bw(y) });
      }
      skinTube(rings, 10, { split: false, material: M.braid });
    });
  }

  // ---- Rigid pieces ----------------------------------------------------------------------
  const part = (name) => {
    const g = new THREE.Group();
    parts[name] = g;
    group.add(g);
    return g;
  };
  const add = (parent, geo, material, pos, scl) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (pos) mesh.position.set(...pos);
    if (scl) mesh.scale.set(...scl);
    parent.add(mesh);
    return mesh;
  };
  const sphere = new THREE.SphereGeometry(1, 40, 28);
  const ball = (parent, material, pos, scl) => add(parent, sphere, material, pos, scl);
  const tube = (parent, rings, material, opts) => add(parent, loft(THREE, rings, opts), material);

  // Head and movable face (see face.js).
  headRig = createHead(THREE, M, { build });
  const restFace = build === 'baby' ? { smileL: 0.75, smileR: 0.75, grin: 0.35, jawOpen: 0, cheekL: 0.12, cheekR: 0.12 } : build === 'child' ? { smileL: 1, smileR: 1, grin: 1.1, jawOpen: 0.1 } : null;
  headRig.group.scale.setScalar(HEAD_MESH.scale);
  headRig.group.position.y = HEAD_MESH.dy - (build === 'baby' ? 0.03 : build === 'child' ? 0.018 : 0);   // a baby's head sits low on a short neck
  part('head').add(headRig.group);

  // "Rehab360" across the chest: a curved label that rides on the upper trunk (not on the baby's bodysuit).
  if (!kid) {   // children's T-shirt and bodysuit are plain
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 112;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const draw = () => {
      const g = cv.getContext('2d');
      g.clearRect(0, 0, 512, 112);
      g.font = "700 84px Figtree, system-ui, sans-serif";
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
      g.fillText(shirtText, 256, 60, 496);
      tex.needsUpdate = true;
    };
    draw();
    if (document.fonts && document.fonts.load) document.fonts.load("700 84px Figtree").then(draw).catch(() => {});
    const w = 0.17, h = w * 112 / 512;
    const geo = new THREE.PlaneGeometry(w, h, 24, 1);
    const p = geo.attributes.position;
    // Lie on the front of the shirt at chest height (the ring nearest 1.33 m), 2 mm proud of it.
    const chest = trunkRings.reduce((best, r) => (Math.abs(r.y - 1.33) < Math.abs(best.y - 1.33) ? r : best));
    const front = [];
    for (let i = 0; i <= 200; i++) { const ph = (i / 200) * Math.PI; front.push(ringPoint(chest, ph)); }
    const zAt = (x) => { let best = front[0]; for (const q of front) if (Math.abs(q[0] - x) < Math.abs(best[0] - x)) best = q; return best[2]; };
    for (let i = 0; i < p.count; i++) p.setZ(i, zAt(p.getX(i)) - bind.thorax2.p[2] + 0.002);
    const label = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.08, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
    label.position.set(0, chest.y - bind.thorax2.p[1], 0);
    part('thorax2').add(label);
  }

  const fingers = {}, arches = {}, bare = {}, shoeParts = {}, footMeshes = {};
  let socksOn = false;   // the baby's white socks
  const SOCK_TOP = 0.165;   // sock cuff height (adult units, from the floor)
  // Hands and feet keep, per vertex, how much it is palm or sole (0..1); recolour() turns that into a lighter tone.
  const extremities = [];
  function extremity(mesh, palmness, shade) {
    const g = mesh.geometry, p = g.attributes.position.array, n = p.length / 3, w = new Float32Array(n), d = new Float32Array(n);
    // Positions are measured in the frame the shape was built in (before the mesh's own position and scale).
    const o = mesh.position, sc = mesh.scale;
    for (let i = 0; i < n; i++) {
      const q = [p[i * 3] * sc.x + o.x, p[i * 3 + 1] * sc.y + o.y, p[i * 3 + 2] * sc.z + o.z];
      w[i] = palmness(q);
      d[i] = shade ? Math.min(0.45, shade(q, w[i])) : 0;
    }
    if (mesh.geometry === sphere) mesh.geometry = sphere.clone();
    mesh.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    extremities.push({ g: mesh.geometry, w, d, mesh });
    return mesh;
  }
  for (const s of ['L', 'R']) {
    const m = s === 'L' ? 1 : -1;
    part('upperArm' + s);
    part('thigh' + s);
    const eb = female ? 0.75 : 1;
    ball(part('forearm' + s), M.skin, [0, 0.002, -0.012 * eb], [0.025 * eb, 0.03 * eb, 0.028 * eb]);    // point of the elbow
    ball(part('shank' + s), M.skin, [0, 0.006, 0.017], [0.031, 0.036, 0.03]);       // kneecap

    // Hand: palm, four fingers with three joints each, and a thumb. In the hand's frame the fingers point down (-Y),
    // the thumb side is +Z and the palm faces -X on the left hand (+X on the right). Palm-side skin is lighter.
    const hand = part('hand' + s);
    const handG = new THREE.Group();          // the woman's hand is smaller and slimmer than the man's
    const hs = female ? [0.93, 0.94, 0.9] : [1, 1, 1];
    handG.scale.set(...hs);
    const wa = 1 / hs[0], wb = 1 / hs[2];      // the wrist end stays the size of the wrist
    hand.add(handG);
    const palmSide = (x, halfThick) => smooth((-m * x / halfThick + 0.15) / 0.6);
    const line = (dist, width) => Math.exp(-((dist / width) ** 2));
    // Palm creases (two across the palm, one curving round the ball of the thumb), wrist creases, and darker skin
    // over the knuckles on the back of the hand.
    const palmShade = ([x, y, z], pw) => {
      const palm = pw * (
        0.2 * line(y - (-0.071 + 0.12 * (z + 0.01)), 0.0017) * smooth((0.02 - z) / 0.006) * smooth((z + 0.042) / 0.004) +
        0.18 * line(y - (-0.06 + 0.2 * (z - 0.0)), 0.0017) * smooth((0.034 - z) / 0.006) * smooth((z + 0.03) / 0.006) +
        0.18 * line(Math.hypot((y + 0.03) / 1.15, z - 0.048) - 0.036, 0.0017) * smooth((0.034 - z) / 0.005) * smooth((-0.006 - y) / 0.006) * smooth((y + 0.076) / 0.006) +
        0.14 * (line(y - 0.003, 0.0013) + line(y + 0.006, 0.0013)) * smooth((0.026 - Math.abs(z)) / 0.006));
      const back = (1 - pw) * smooth((-0.08 - y) / 0.006) * 0.12;
      return palm + back;
    };
    extremity(tube(handG, [
      { t: 0.024, a: 0.0208 * wa, b: 0.0255 * wb, ca: m * 0.0028 * wa }, { t: 0.008, a: 0.021 * wa, b: 0.0275 * wb, ca: m * 0.0026 * wa }, { t: -0.008, a: 0.0188 * wa, b: 0.0298 * (1 + (wb - 1) * 0.5), ca: m * 0.0026 * wa }, { t: -0.024, a: 0.0156, b: 0.0345, cb: 0.001 },
      { t: -0.044, a: 0.0148, b: 0.0398, cb: 0.0018, ca: m * 0.0006 }, { t: -0.064, a: 0.0144, b: 0.0425, cb: 0.0012, ca: m * 0.001 },
      { t: -0.08, a: 0.0141, b: 0.0435, cb: 0.0004, ca: m * 0.0016 }, { t: -0.09, a: 0.0136, b: 0.0425, ca: m * 0.0017 }, { t: -0.096, a: 0.0118, b: 0.04, ca: m * 0.0012 },
    ], M.extremity, { seg: 40, step: 0.0016 }), (p) => palmSide(p[0] - m * 0.007 * smooth((p[2] - 0.012) / 0.018) - m * 0.004 * smooth((-p[2] - 0.02) / 0.012), 0.021) * smooth((-0.002 - p[1]) / 0.012), palmShade);   // the wrist end tucks inside the forearm
    {
      const pg = handG.children[handG.children.length - 1].geometry, pp = pg.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
        const palmFace = smooth((-m * x / 0.012 + 0.2) / 0.7), backFace = smooth((m * x / 0.012 + 0.2) / 0.7);
        const g = (dy, sy, dz, sz) => Math.exp(-((dy / sy) ** 2) - ((dz / sz) ** 2));
        // Ball of the thumb: a long rounded pad running from near the wrist toward the base of the index finger.
        const thenar = g(y + 0.03 - 0.25 * (z - 0.024), 0.017, z - 0.024, 0.0125);
        // Outer pad under the little finger: longer and flatter.
        const hypo = g(y + 0.05, 0.024, z + 0.031, 0.0095);
        // Pads under the knuckles where the fingers join the palm.
        const heel = g(y + 0.082, 0.007, z + 0.004, 0.034);
        // Slight hollow in the middle of the palm.
        const hollow = g(y + 0.052, 0.016, z + 0.002, 0.014);
        const palmOut = palmFace * (0.0062 * thenar + 0.0042 * hypo + 0.0014 * heel - 0.0016 * hollow);
        // Veins on the back of the hand, a little stronger on the man.
        const vein = (zc, slope, w) => Math.exp(-(((z - zc - slope * (y + 0.03)) / w) ** 2)) * smooth((y + 0.082) / 0.01) * smooth((0.004 - y) / 0.01);
        const backOut = backFace * (female ? 0.0004 : 0.0007) * (vein(0.006, 0.35, 0.0016) + 0.8 * vein(-0.016, -0.2, 0.0014) + 0.6 * vein(0.022, 0.1, 0.0013));
        pp.setX(i, x + m * (backOut - palmOut));
        pp.setZ(i, z + 0.0018 * thenar * palmFace);
        pp.setY(i, y - knuckleDrop(z) * smooth((-0.06 - y) / 0.03));
      }
      pg.computeVertexNormals();
    }
    // Pads of the palm: the ball of the thumb and the outer edge.
    FINGERS.forEach(([z, , r]) => {
      extremity(add(handG, new THREE.SphereGeometry(1, 12, 16), M.extremity, [m * 0.0114, -0.06, z * 0.8], [0.0024, 0.032, 0.0028]), () => 0);
    });
    const joints = [];
    // A finger or thumb: tapered bones that are slightly flatter than wide, with a nail on the last one.
    const digit = (parent, lengths, radius, nailScale = 1, palmShift = 0) => {
      let g = parent;
      const chain = [];
      lengths.forEach((len, i) => {
        const j = new THREE.Group();
        if (i) j.position.y = -lengths[i - 1];
        g.add(j);
        const r0 = radius * (1 - i * 0.08), r1 = r0 * (i === lengths.length - 1 ? 0.86 : 0.93);
        const last = i === lengths.length - 1;
        extremity(tube(j, last ? [
          { t: 0, a: r0 * 0.95, b: r0 * 1.04, ca: m * r0 * 0.06 }, { t: -len * 0.35, a: r0 * 0.86, b: r0 * 0.95 },
          { t: -len * 0.62, a: r0 * 0.88, b: r0 * 0.97, ca: -m * r0 * 0.1 }, { t: -len * 0.84, a: r1 * 0.78, b: r1 * 0.92, ca: -m * r0 * 0.12 },
        ] : [
          { t: 0, a: r0 * 0.98, b: r0 * 1.06, ca: m * r0 * 0.1 }, { t: -len * 0.18, a: r0 * 0.9, b: r0 * 1.0, ca: m * r0 * 0.03 },
          { t: -len * 0.55, a: r0 * 0.82, b: r0 * 0.92 }, { t: -len, a: r1 * 0.9, b: r1 * 1.0 },
        ], M.extremity, { seg: 22, step: 0.0013 }), (p) => palmSide(p[0] - m * r0 * palmShift * (i ? 1 : 1.4), r0), ([x, y], pw) => {
          const ends = (i ? line(y, 0.0013) : 0) + (last ? 0 : line(y + len, 0.0013));
          const wrinkles = (1 - pw) * (last ? 0 : (line(y + len * 0.93, 0.0007) + line(y + len * 0.86, 0.0007)) * 0.5 + line(y + len, 0.004) * 0.6);
          return pw * ends * 0.3 + wrinkles * 0.22 + (last ? 0 : (1 - pw) * line(y, 0.004) * (i ? 0.1 : 0.06));
        });
        if (last) {
          const nail = add(j, new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.nail, [m * r1 * 0.66, -len * 0.6, 0], [r1 * 0.78 * nailScale, r1 * 0.28, len * 0.34]);
          nail.rotation.set(0, 0, -m * Math.PI / 2);
        }
        chain.push(j);
        g = j;
      });
      return chain;
    };
    FINGERS.forEach(([z, len, r]) => {
      const base = new THREE.Group();
      base.position.set(0, -0.09 - knuckleDrop(z), z);
      handG.add(base);
      const bf = build === 'baby' ? 0.82 : 1, br = build === 'baby' ? 1.4 : 1;   // a baby's fingers are short and plump
      joints.push(digit(base, [len * bf, len * PHALANX[1] * bf, len * PHALANX[2] * bf], r * br));
    });
    // Thumb: starts at the thumb side of the palm near the wrist and bends ACROSS the palm.
    const thumbBase = new THREE.Group();
    thumbBase.position.set(-m * 0.008, -0.015, 0.03);
    handG.add(thumbBase);
    const thumb = build === 'baby' ? digit(thumbBase, THUMB.map((v) => v * 0.85), 0.0112 * 1.35, 1.05, 0.55) : digit(thumbBase, THUMB, 0.0112, 1.05, 0.55);
    fingers[s] = { joints, thumb, thumbBase, m };

    // Foot: heel, arch and forefoot, with five toes on the toe segment. The sole is lighter than the top.
    const foot = part('foot' + s);
    const footMesh = tube(foot, [
      { t: -0.05, a: 0.0145, b: 0.024, cb: -0.0555 }, { t: -0.045, a: 0.019, b: 0.029, cb: -0.0505 }, { t: -0.035, a: 0.023, b: 0.033, cb: -0.0465 },
      { t: -0.02, a: 0.026, b: 0.035, cb: -0.0455 }, { t: -0.004, a: 0.029, b: 0.036, cb: -0.045 }, { t: 0.016, a: 0.032, b: 0.035, cb: -0.046 },
      { t: 0.04, a: 0.037, b: 0.033, cb: -0.049 }, { t: 0.072, a: 0.041, b: 0.028, cb: -0.054 },
      { t: 0.104, a: 0.045, b: 0.0205, cb: -0.0605 }, { t: 0.13, a: 0.046, b: 0.017, cb: -0.0635 },
    ], M.extremity, { axis: 'z', seg: 40, step: 0.0025 });
    {
      const fp = footMesh.geometry.attributes.position;
      for (let i = 0; i < fp.count; i++) {
        const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i);
        const lift = 0.0085 * Math.exp(-(((z - 0.012) / 0.034) ** 2)) * smooth((-m * x) / 0.024 + 0.25) * smooth((-0.064 - y) / 0.012);
        // Tendons fanning from the front of the ankle to the toes; the big toe's is the strongest.
        let ridge = 0;
        [[-0.006, -0.03, 0.0017], [0.0, -0.008, 0.001], [0.004, 0.009, 0.0009], [0.008, 0.023, 0.0008]].forEach(([x0, x1, h]) => {
          const xl = m * (x0 + (x1 - x0) * (z - 0.02) / 0.11);
          ridge += h * Math.exp(-(((x - xl) / 0.0028) ** 2));
        });
        ridge *= smooth((z - 0.025) / 0.02) * smooth((0.125 - z) / 0.02) * smooth((y + 0.058) / 0.012);
        fp.setY(i, y + lift + ridge);
        // The heel's underside is broad and flat on the floor, not a rounded point: widen its lower half.
        fp.setX(i, x * (1 + 0.32 * smooth((-0.058 - y) / 0.016) * smooth((0.015 - z) / 0.03)));
      }
      footMesh.geometry.computeVertexNormals();
    }
    // Darker creases across the front of the ankle, and slightly darker skin over the heel and the top of the toes' base.
    extremity(footMesh, (p) => smooth((-0.066 - p[1]) / 0.01), ([x, y, z], pw) => (1 - pw) * (
      0.08 * (line(z - 0.026 + 0.25 * (y + 0.005), 0.0015) + 0.7 * line(z - 0.033 + 0.25 * (y + 0.01), 0.0015)) * smooth((0.022 - Math.abs(x)) / 0.008) * smooth((y + 0.03) / 0.008) +
      0.07 * smooth((-0.036 - z) / 0.01)));
    arches[s] = { geo: footMesh.geometry, base: Float32Array.from(footMesh.geometry.attributes.position.array), m, last: 0 };
    const toes = part('toes' + s);
    const toesStart = toes.children.length;
    extremity(add(toes, new THREE.SphereGeometry(1, 24, 14), M.extremity, [0, -0.0012, -0.004], [0.044, 0.0138, 0.016]), (p) => smooth((-p[1] / 0.0138 + 0.1) / 0.6));
    // Toes: tapered, slightly flattened, resting on their pads with the tips curling down a little; a nail on each.
    [[-0.0305, 0.044, 0.0142], [-0.0072, 0.037, 0.0102], [0.0095, 0.033, 0.0096], [0.024, 0.029, 0.009], [0.0365, 0.024, 0.0083]].forEach(([x, len, r], k) => {
      const cy = -0.0148 + r * 0.9;
      const rings = [
        { t: -0.012, a: r * 1.08, b: r * 0.98, ca: m * x, cb: cy - r * 0.02 }, { t: len * 0.2, a: r * 1.0, b: r * 0.9, ca: m * x, cb: cy - r * 0.04 },
        { t: len * 0.42, a: r * 0.9, b: r * 0.78, ca: m * x * 1.02, cb: cy - r * 0.1 }, { t: len * 0.62, a: r * 0.94, b: r * 0.76, ca: m * x * 1.03, cb: cy - r * 0.16 },
        { t: len * 0.82, a: r * 0.88, b: r * 0.68, ca: m * x * 1.04, cb: cy - r * 0.24 },
      ];
      extremity(tube(toes, rings, M.extremity, { axis: 'z', seg: 20, step: 0.0013 }), (p) => smooth((cy - r * 0.35 - p[1]) / (r * 0.5)), ([, y, z], pw) =>
        pw * 0.25 * (line(z - len * 0.4, 0.0012) + (k ? line(z - len * 0.66, 0.001) : 0)) +
        (1 - pw) * (0.18 * (line(z - len * 0.36, 0.0008) + line(z - len * 0.44, 0.0008)) + 0.1 * line(z - len * 0.4, 0.004)));
      const nail = add(toes, new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.nail, [m * x * 1.04, cy + r * 0.38, len * 0.74], [r * (k ? 0.62 : 0.72), r * 0.14, r * (k ? 0.7 : 0.85)]);
      nail.rotation.x = 0.2;
    });
    bare[s] = [footMesh, ...toes.children.slice(toesStart)];
    footMeshes[s] = footMesh;

    const shoeF = new THREE.Group(), shoeT = new THREE.Group();
    foot.add(shoeF); toes.add(shoeT);
    if (build === 'baby') {
      // Socks: the foot and lower shin are coloured as white cotton (see recolour), so the sock fits the skin
      // exactly; the toes are covered by one soft rounded cap.
      footMesh.userData.sock = true;
      bare[s] = toes.children.slice(toesStart);
      tube(shoeT, [{ t: -0.008, a: 0.05, b: 0.017, ca: m * 0.003, cb: -0.0025 }, { t: 0.022, a: 0.049, b: 0.0155, ca: m * 0.003, cb: -0.003 },
        { t: 0.038, a: 0.042, b: 0.0135, ca: m * 0.002, cb: -0.004 }, { t: 0.05, a: 0.028, b: 0.0105, ca: m * 0.0, cb: -0.005 }], M.sock, { axis: 'z', seg: 28, caps: [false, true] });
      shoeParts[s] = [shoeF, shoeT];
      continue;
    }
    // Trainers: white sole, navy upper with white laces (the child's are white with a blue side stripe).
    // The shoe bends at the ball of the foot like the foot does.
    // Sole (white) and upper (navy). The two halves meet at the ball of the foot without end caps, so the shoe reads as one piece.
    tube(shoeF, [
      { t: -0.079, a: 0.031, b: 0.015, cb: -0.065 }, { t: -0.064, a: 0.038, b: 0.016, cb: -0.064 }, { t: -0.02, a: 0.041, b: 0.0155, cb: -0.0645 },
      { t: 0.04, a: 0.044, b: 0.014, cb: -0.066 }, { t: 0.1, a: 0.047, b: 0.0128, cb: -0.0672 }, { t: 0.131, a: 0.048, b: 0.0125, cb: -0.0675 },
    ], M.sole, { axis: 'z', seg: 32, caps: [true, false] });
    const up = [
      { t: -0.075, a: 0.029, b: 0.031, cb: -0.024 }, { t: -0.062, a: 0.036, b: 0.039, cb: -0.018 }, { t: -0.035, a: 0.04, b: 0.043, cb: -0.016 },
      { t: -0.005, a: 0.042, b: 0.041, cb: -0.02 }, { t: 0.035, a: 0.044, b: 0.035, cb: -0.028 }, { t: 0.08, a: 0.046, b: 0.029, cb: -0.036 }, { t: 0.131, a: 0.047, b: 0.025, cb: -0.04 },
    ];
    tube(shoeF, up, M.shoe, { axis: 'z', seg: 32, caps: [true, false] });
    add(shoeF, new THREE.TorusGeometry(0.032, 0.0055, 8, 28), M.shoe, [0, 0.012, -0.03]).rotation.x = Math.PI / 2 - 0.3;   // padded collar
    const topAt = (z) => { let i = 0; while (i < up.length - 2 && z > up[i + 1].t) i++; const t = (z - up[i].t) / (up[i + 1].t - up[i].t); return (up[i].cb + up[i].b) + ((up[i + 1].cb + up[i + 1].b) - (up[i].cb + up[i].b)) * t; };
    for (let i = 0; i < 4; i++) {   // laces on top of the upper
      const z = 0.012 + i * 0.019;
      const lace = add(shoeF, new THREE.BoxGeometry(0.024 - i * 0.0015, 0.0022, 0.0042), M.lace, [0, topAt(z) + 0.0012, z]);
      lace.rotation.x = -Math.atan2(topAt(z + 0.005) - topAt(z - 0.005), 0.01);
    }
    add(shoeF, new THREE.BoxGeometry(0.005, 0.028, 0.01), M.lace, [0, -0.02, -0.077]);   // heel tab
    if (build === 'child') for (const side of [1, -1]) {   // blue stripe along each side of the child's trainer
      const st = add(shoeF, new THREE.SphereGeometry(1, 20, 10), M.accent, [side * 0.0432, -0.036, 0.015], [0.0035, 0.0075, 0.042]);
      st.rotation.x = 0.18;
    }
    tube(shoeT, [{ t: -0.001, a: 0.048, b: 0.0125, cb: -0.0025 }, { t: 0.03, a: 0.047, b: 0.0122, cb: -0.0022 }, { t: 0.058, a: 0.042, b: 0.011, cb: 0.0 }, { t: 0.075, a: 0.028, b: 0.0085, cb: 0.005 }], M.sole, { axis: 'z', seg: 32, caps: [false, true] });
    tube(shoeT, [{ t: -0.001, a: 0.047, b: 0.025, cb: 0.0245 }, { t: 0.03, a: 0.046, b: 0.022, cb: 0.0205 }, { t: 0.056, a: 0.041, b: 0.018, cb: 0.016 }, { t: 0.071, a: 0.029, b: 0.012, cb: 0.012 }], M.shoe, { axis: 'z', seg: 32, caps: [false, true] });
    shoeParts[s] = [shoeF, shoeT];
  }

  // Watch on the left wrist: strap round the forearm just above the wrist, face on the back of the wrist (adults only).
  if (!kid) {
    const fa = parts.forearmL, w = new THREE.Group();
    w.position.set(0, -0.232, 0);
    fa.add(w);
    const strap = add(w, new THREE.TorusGeometry(1, 0.16, 10, 36), M.watch);
    strap.rotation.x = Math.PI / 2;
    strap.scale.set(0.024, 0.03, 0.06);
    const face = add(w, new THREE.BoxGeometry(0.008, 0.032, 0.026), M.watch, [0.0245, 0, -0.001]);
    add(w, new THREE.BoxGeometry(0.0012, 0.026, 0.02), M.screen, [0.0291, 0, -0.001]);
    face.castShadow = true;
  }

  const SOCK_COLOUR = new THREE.Color('#ecebe7');
  function recolour() {
    for (const e of extremities) if (e.mesh && e.mesh.userData.sock) e.sock = true;
    for (const sk of skins) {
      for (let v = 0; v < sk.V; v++) {
        let c = palette[sk.keys[v]];
        if (socksOn && sk.keys[v] === 'skin' && sk.ry[v] < SOCK_TOP) c = SOCK_COLOUR;
        sk.col[v * 3] = c.r; sk.col[v * 3 + 1] = c.g; sk.col[v * 3 + 2] = c.b;
      }
      sk.g.attributes.color.needsUpdate = true;
    }
    M.skin.color.copy(palette.skin);
    M.lips.color.copy(palette.skin).lerp(new THREE.Color('#4a1a1f'), 0.5);
    // Palms and soles: lighter and warmer, much more so on darker skin. Nails: pinkish, lighter than the skin.
    const lum = 0.3 * palette.skin.r + 0.59 * palette.skin.g + 0.11 * palette.skin.b;
    const palm = palette.skin.clone().lerp(new THREE.Color('#b9806a'), 0.55 - 0.42 * Math.min(1, lum * 1.6));
    M.nail.color.copy(palette.skin).lerp(new THREE.Color('#b98676'), 0.42);
    for (const e of extremities) {
      const c = e.g.attributes.color.array;
      if (socksOn && e.sock) {
        for (let i = 0; i < e.w.length; i++) { const k = 1 - e.d[i] * 0.15; c[i * 3] = SOCK_COLOUR.r * k; c[i * 3 + 1] = SOCK_COLOUR.g * k; c[i * 3 + 2] = SOCK_COLOUR.b * k; }
        e.g.attributes.color.needsUpdate = true;
        continue;
      }
      for (let i = 0; i < e.w.length; i++) {
        const k = e.w[i], dk = 1 - e.d[i], warm = 1 - e.d[i] * 0.35;   // creases go darker and slightly warmer
        c[i * 3] = (palette.skin.r + (palm.r - palette.skin.r) * k) * dk;
        c[i * 3 + 1] = (palette.skin.g + (palm.g - palette.skin.g) * k) * dk * warm;
        c[i * 3 + 2] = (palette.skin.b + (palm.b - palette.skin.b) * k) * dk * warm;
      }
      e.g.attributes.color.needsUpdate = true;
    }
    if (headRig) headRig.setSkin(palette.skin);
  }
  recolour();
  // Shoes default set once everything exists (see the end of createFigure).

  // Per-frame: move rigid pieces, then re-skin the tubes.
  const mats = new Float32Array(boneNames.length * 12);
  // Per-bone scale (children): offsets from the bone are scaled in the bone's own frame before rotating.
  const boneScale = boneNames.map((n) => segScale(bodyName, n));
  function setBone(i, p, q) {
    const [x, y, z, w] = q, o = i * 12, [kx, ky, kz] = boneScale[i];
    mats[o] = (1 - 2 * (y * y + z * z)) * kx; mats[o + 1] = 2 * (x * y - z * w) * ky; mats[o + 2] = 2 * (x * z + y * w) * kz;
    mats[o + 3] = 2 * (x * y + z * w) * kx; mats[o + 4] = (1 - 2 * (x * x + z * z)) * ky; mats[o + 5] = 2 * (y * z - x * w) * kz;
    mats[o + 6] = 2 * (x * z - y * w) * kx; mats[o + 7] = 2 * (y * z + x * w) * ky; mats[o + 8] = (1 - 2 * (x * x + y * y)) * kz;
    mats[o + 9] = p[0]; mats[o + 10] = p[1]; mats[o + 11] = p[2];
  }

  const basis = new THREE.Matrix4();
  function update(solved) {
    const S = solved.seg;
    headRig.update(restFace ? Object.fromEntries(Object.entries({ ...restFace, ...(solved.face || {}) }).map(([k, v]) => [k, v || restFace[k] || 0])) : solved.face);
    for (const name in parts) {
      const s = S[name];
      parts[name].position.set(s.p[0], s.p[1], s.p[2]);
      parts[name].quaternion.set(s.q[0], s.q[1], s.q[2], s.q[3]);
    }
    // Short foot: lift the inner arch of the sole (the foot shape itself changes).
    for (const s of ['L', 'R']) {
      const a = arches[s], lift = solved.arch ? solved.arch[s] : 0;
      if (lift === a.last) continue;
      a.last = lift;
      const pos = a.geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const x = a.base[i], y = a.base[i + 1], z = a.base[i + 2];
        const along = Math.exp(-(((z - 0.045) / 0.04) ** 2));
        const inner = smooth((-a.m * x + 0.012) / 0.04), under = smooth((-0.045 - y) / 0.03);
        pos[i + 1] = y + lift * 0.03 * along * inner * under;
        pos[i + 2] = z - lift * 0.006 * smooth((z - 0.045) / 0.08);   // the ball of the foot draws slightly toward the heel
      }
      a.geo.attributes.position.needsUpdate = true;
      a.geo.computeVertexNormals();
    }
    for (const s of ['L', 'R']) {
      const { joints, thumb, thumbBase, m } = fingers[s];
      // fingers: curl closes the whole hand; mcp/pip/dip add bend at one joint row (0..1);
      // spread fans the fingers; touch 1..4 brings the thumb tip to that fingertip.
      const fp = solved.fingers ? solved.fingers[s] : { curl: solved.curl[s] };
      const c = Math.max(0, Math.min(1, fp.curl || 0));
      const lim = (v) => Math.max(0, Math.min(1.08, v));
      const touch = fp.touch || 0, spread = fp.spread || 0;
      const tips = [];
      joints.forEach((chain, f) => {
        const t = Math.max(0, 1 - Math.abs(touch - (f + 1)));
        const own = f === 3 ? (fp.little || 0) : 0;   // little: extra curl for the little finger only
        const ang = [
          0.08 + 1.45 * lim(c + own + (fp.mcp || 0) + TOUCH_BEND.mcp[f] * t),
          0.12 + 1.65 * lim(c + own + (fp.pip || 0) + TOUCH_BEND.pip[f] * t),
          0.08 + 1.1 * lim(c + own + (fp.dip || 0) + TOUCH_BEND.dip * t),
        ];
        const fan = (1.5 - f) * (0.05 * (1 - c) + 0.26 * spread);
        chain.forEach((j, i) => { j.rotation.z = -m * ang[i]; });
        chain[0].rotation.x = fan;
        // Where this fingertip is, in the hand frame (used to aim the thumb).
        let tip = [0, -0.09 - knuckleDrop(FINGERS[f][0]), FINGERS[f][0]], total = 0;
        ang.forEach((a, i) => {
          total += a;
          const len = FINGERS[f][1] * PHALANX[i];
          tip = vadd(tip, [-m * Math.sin(total) * len, -Math.cos(total) * len, 0]);
        });
        tips.push(tip);
      });

      // Thumb. d = where it points, side = which way it bends, b = bend at its two joints.
      const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const tc = Math.max(c, fp.thumb || 0);   // thumb: tuck the thumb across the palm on its own
      let d = mix3([-m * 0.3, -0.8, 0.52 + 0.3 * spread], [-m * 0.6, -0.66, -0.22], tc);   // relaxed -> lying across the closed fingers
      let side = mix3([-m * 0.5, -0.1, -1], [m * 0.15, -0.35, -1], tc);
      let bend = 0.2 + 0.5 * tc;
      const on = Math.min(1, touch);
      if (on > 0) {
        const f0 = Math.max(0, Math.min(3, Math.floor(touch - 1))), f1 = Math.min(3, f0 + 1);
        const target = mix3(tips[f0], tips[f1], Math.max(0, Math.min(1, touch - 1 - f0)));
        const base = [thumbBase.position.x, thumbBase.position.y, thumbBase.position.z];
        d = mix3(d, vnorm(vsub(vadd(target, [m * 0.008, 0, 0]), base)), on);
        side = mix3(side, [-m * 0.35, -0.6, -1], on);
        bend = bend + (0.32 - bend) * on;
      }
      // Aim the straight line from thumb base to thumb tip along d, bending toward `side`.
      const B = [0, bend, bend * 2];
      const cx = THUMB.reduce((sum, len, i) => sum + len * Math.sin(B[i]), 0), cy = THUMB.reduce((sum, len, i) => sum + len * Math.cos(B[i]), 0);
      const phi = Math.atan2(cx, cy);
      const u = vnorm(d);
      const v = vnorm(vsub(side, vscale(u, vdot(side, u))));
      const down = vsub(vscale(u, Math.cos(phi)), vscale(v, Math.sin(phi)));
      const curlDir = vadd(vscale(u, Math.sin(phi)), vscale(v, Math.cos(phi)));
      const ex = vscale(curlDir, -m), ey = vscale(down, -1), ez = vcross(ex, ey);
      basis.makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez));
      thumbBase.quaternion.setFromRotationMatrix(basis);
      thumb[1].rotation.z = -m * bend;
      thumb[2].rotation.z = -m * bend;
    }

    boneNames.forEach((n, i) => { if (S[n]) setBone(i, S[n].p, S[n].q); });
    for (const s of ['L', 'R']) {
      // Forearm without its pronation twist, so the twist can be spread from elbow to wrist.
      const ua = S['upperArm' + s], fa = S['forearm' + s];
      const q = qmul(qFromTo(qrot(ua.q, [0, -1, 0]), qrot(fa.q, [0, -1, 0])), ua.q);
      setBone(boneIndex['forearmNT' + s], fa.p, q);
    }
    for (const sk of skins) {
      const { pos, bi, bw, off, V, K } = sk;
      for (let v = 0; v < V; v++) {
        let x = 0, y = 0, z = 0;
        for (let k = 0; k < K; k++) {
          const w = bw[v * K + k];
          if (w === 0) continue;
          const o = bi[v * K + k] * 12, f = (v * K + k) * 3;
          const ox = off[f], oy = off[f + 1], oz = off[f + 2];
          x += w * (mats[o] * ox + mats[o + 1] * oy + mats[o + 2] * oz + mats[o + 9]);
          y += w * (mats[o + 3] * ox + mats[o + 4] * oy + mats[o + 5] * oz + mats[o + 10]);
          z += w * (mats[o + 6] * ox + mats[o + 7] * oy + mats[o + 8] * oz + mats[o + 11]);
        }
        pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
      }
      if (sk.belly && solved.breath && solved.breath.belly) {
        // Breathing: push the front of the abdomen out along the lower trunk's forward axis.
        const o = boneIndex.lumbar2 * 12, amt = solved.breath.belly * 0.032;
        const ax = mats[o + 2] * amt, ay = mats[o + 5] * amt, az = mats[o + 8] * amt;
        for (let v = 0; v < V; v++) {
          const b = sk.belly[v];
          if (b) { pos[v * 3] += ax * b; pos[v * 3 + 1] += ay * b; pos[v * 3 + 2] += az * b; }
        }
      }
      sk.g.attributes.position.needsUpdate = true;
      sk.g.computeVertexNormals();
    }
  }

  // Rigid pieces take the same per-segment scale as the skin.
  for (const n in parts) parts[n].scale.set(...segScale(bodyName, n));
  const api = {
    group,
    body: bodyName,
    parts,
    update,
    build,
    get skinHex() { return '#' + palette.skin.getHexString(); },
    // Trainers on or bare feet (bare for exercises where the toes and arch must be seen).
    setShoes(on) {
      // (For the baby, 'shoes' are white socks.)
      for (const s of ['L', 'R']) {
        for (const m of bare[s]) m.visible = !on;
        for (const g of shoeParts[s]) g.visible = on;
      }
      if (build === 'baby' && socksOn !== on) { socksOn = on; recolour(); }
    },
    setSkin(hex) { palette.skin.set(hex); recolour(); },
    dispose() {
      if (headRig && headRig.dispose) headRig.dispose();
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    },
    setClothing(topHex, shortsHex) { palette.top.set(topHex); palette.shorts.set(shortsHex); recolour(); },
  };
  api.setShoes(shoes);
  return api;
}

export { loft, BODY };
