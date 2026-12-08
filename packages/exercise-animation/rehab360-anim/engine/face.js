// The head and its movable face. Everything is driven by pose.face (values 0..1 unless noted):
//
//   browL, browR      eyebrow raise
//   eyeL, eyeR        eye closure (0 open, 1 closed)
//   noseWrinkle       nose scrunch
//   smileL, smileR    mouth corner lift (closed-lip smile)
//   pucker            lips pushed forward and together
//   cheekL, cheekR    cheek puffed with air
//   lipsTight         lips pressed together
//   jawOpen           mouth opening (1 = wide)
//   jawSide           lower jaw glide, -1 (figure's right) .. +1 (figure's left)
//   tongueUp          tongue tip on the roof of the mouth (seen only when the mouth is open)
//
// Left and right are the FIGURE's left and right. The head frame has +Y up and +Z out of the face.
//
// The head is one high-resolution surface. Its outline comes from a table of elliptical rings; the face
// (nose, brow ridge, eye sockets, cheekbones, lips, chin, jaw angle) is sculpted into it by smooth
// displacements. The lips are part of that surface: the surface is split along the line between the
// lips, so the lower lip follows the jaw and the mouth opens like a real mouth onto teeth, tongue and a
// dark interior. Skin shading, lip colour, eyebrows, the hairline and the beard are painted into a
// texture, so their edges are soft and they move with the skin.

export const NEUTRAL_FACE = {
  browL: 0, browR: 0, eyeL: 0, eyeR: 0, noseWrinkle: 0, smileL: 0, smileR: 0, pucker: 0,
  cheekL: 0, cheekR: 0, lipsTight: 0, jawOpen: 0, jawSide: 0, tongueUp: 0,
};

// Head outline per build: [y, half width, half depth, depth centre], chin (y = 0) to crown.
const PROFILES = {
  male: [
    [-0.004, 0.018, 0.02, 0.05], [0.0, 0.031, 0.03, 0.05], [0.015, 0.048, 0.044, 0.042], [0.033, 0.061, 0.056, 0.033],
    [0.055, 0.067, 0.066, 0.024], [0.08, 0.0715, 0.077, 0.015], [0.105, 0.0745, 0.085, 0.009], [0.13, 0.0768, 0.0905, 0.004],
    [0.155, 0.0768, 0.093, 0.0], [0.178, 0.0705, 0.088, -0.002], [0.195, 0.056, 0.073, -0.004], [0.205, 0.034, 0.046, -0.005], [0.2095, 0.012, 0.017, -0.005],
  ],
  female: [
    [-0.004, 0.016, 0.019, 0.049], [0.0, 0.027, 0.028, 0.049], [0.015, 0.043, 0.042, 0.042], [0.033, 0.055, 0.054, 0.033],
    [0.055, 0.0625, 0.065, 0.024], [0.08, 0.068, 0.076, 0.015], [0.105, 0.072, 0.084, 0.009], [0.13, 0.0745, 0.0895, 0.004],
    [0.155, 0.0745, 0.0915, 0.0], [0.178, 0.0685, 0.0865, -0.002], [0.195, 0.0545, 0.072, -0.004], [0.205, 0.033, 0.045, -0.005], [0.2095, 0.012, 0.017, -0.005],
  ],
};
// Children: built from the woman's outline with a smaller lower face and a fuller, rounder skull.
// k blends smoothly from `lower` at the chin to `upper` at the crown, so there is no corner in the outline.
// nape: extra depth added behind the lower head (front edge unchanged), so the back of a child's skull
// runs down into the neck instead of being cut away under the ear.
const kidProfile = (lower, upper, depth, nape) => PROFILES.female.map(([y, w, d, c]) => {
  const t = Math.min(1, Math.max(0, y / 0.2)), e = t * t * (3 - 2 * t), k = lower + (upper - lower) * e;
  const dd = d * (lower + (depth - lower) * e), fill = nape * Math.max(0, 1 - y / 0.1) * Math.min(1, (y + 0.004) / 0.02);
  return [y, w * k, dd + fill / 2, c - fill / 2];
});
// The baby: a round lower face (full jaw, no jaw angle) on the same rows; the skull above the eyes is then
// made taller and rounder by BABY_WARP, which is what puts a baby's eyes near the middle of the head.
PROFILES.baby = [
  [-0.004, 0.026, 0.022, 0.042], [0.0, 0.041, 0.033, 0.042], [0.015, 0.0565, 0.048, 0.037], [0.033, 0.0675, 0.059, 0.03],
  [0.055, 0.0732, 0.069, 0.022], [0.08, 0.0745, 0.0778, 0.014], [0.105, 0.0745, 0.085, 0.007], [0.13, 0.0755, 0.0905, 0.001],
  [0.155, 0.0758, 0.093, -0.004], [0.178, 0.0705, 0.0895, -0.007], [0.195, 0.057, 0.076, -0.009], [0.205, 0.035, 0.048, -0.009], [0.2095, 0.012, 0.017, -0.009],
].map(([y, w, d, c]) => {
  // The back of a baby's head stays full right down to the neck (the skull hangs over the nape) instead of
  // sloping straight in: push the back edge out to at least this depth, keeping the face where it is.
  const front = c + d, t5 = Math.min(1, Math.max(0, (y + 0.004) / 0.05)), back = Math.min(c - d, -(0.07 + 0.045 * t5 * t5 * (3 - 2 * t5)) * (y > 0.17 ? Math.max(0, 1 - (y - 0.17) / 0.045) : 1));
  return [y, w, (front - back) / 2, (front + back) / 2];
});
// The child (about 6 years): between the woman's outline and the baby's: a rounder, shorter lower face than an
// adult and a larger skull, but a longer face and more chin than the baby.
PROFILES.child = PROFILES.female.map((r, i) => { const k = 0.42 + 0.3 * Math.min(1, r[0] / 0.13); return r.map((v, j) => (j === 0 ? v : v * (1 - k) + PROFILES.baby[i][j] * k)); });
// The baby's face is the child's with a slightly fuller lower face (the round shape alone gave a square jaw).
{
  const babyRound = PROFILES.baby;
  PROFILES.baby = PROFILES.child.map((r, i) => { const k = 0.25 * Math.max(0, 1 - r[0] / 0.08); return r.map((v, j) => (j === 0 ? v : v * (1 - k) + babyRound[i][j] * k)); });
}
// Baby skull: above the eyes the head grows taller (y), wider and deeper (x, z), giving the high rounded forehead
// and large cranium of an infant. Points below the eyes are left as they are, so the face features keep their places.
const skullWarp = (k) => (p) => {
  const y = p[1];
  // Widest a little above the eyes and tapering to a round dome (not a tall box).
  const grow = 1 + k * (0.15 * smooth((y - 0.07) / 0.08) - 0.06 * smooth((y - 0.15) / 0.05) - 0.08 * smooth((y - 0.185) / 0.03));
  p[0] *= grow;
  // The back of a young head bulges behind the neck; the forehead rounds forward.
  p[2] = 0.004 + (p[2] - 0.004) * grow * (p[2] < 0 ? 1 + k * (0.06 * smooth((y - 0.04) / 0.08) + 0.1 * Math.exp(-(((y - 0.135) / 0.055) ** 2))) : 1 + k * 0.04 * smooth((y - 0.11) / 0.04));
  // A taller skull above the eyes, most of it in the forehead.
  p[1] = y + k * (0.24 * Math.max(0, y - 0.112) + 0.003 * smooth((y - 0.1) / 0.03));
  return p;
};
const BABY_WARP = skullWarp(0.75), CHILD_WARP = skullWarp(0.5);
// Face features per build (metres). Changing these reshapes the face.
//   mouthW: half width of the mouth; lipUH / lipLH: height of the red of the upper / lower lip;
//   lipUD / lipLD: how far each lip stands out; brow*: eyebrow arch height and thickness (head, tail).
const FEATURES = {
  male: {
    nose: 0.0175, noseW: 1, alae: 0.0058, alaeX: 0.0138, cheek: 0.0045, jawAngle: 0.0045, chin: 0.0048, brow: 0.0032, smileLines: 0.0006,
    mouthW: 0.0255, lipUH: 0.0068, lipLH: 0.0088, lipUD: 0.004, lipLD: 0.005, browArch: 0.002, browThick: 0.0043, browTail: 0.0013,
  },
  female: {
    nose: 0.0148, noseW: 0.88, alae: 0.0048, alaeX: 0.0125, cheek: 0.005, jawAngle: 0.0015, chin: 0.0036, brow: 0.002, smileLines: 0.0002,
    mouthW: 0.024, lipUH: 0.0076, lipLH: 0.0098, lipUD: 0.0047, lipLD: 0.006, browArch: 0.0028, browThick: 0.003, browTail: 0.0009,
  },
  // Child: a broad, soft nose with a low bridge, full cheeks, a rounded chin, little brow ridge, full lips.
  child: {
    nose: 0.0092, noseW: 1.0, alae: 0.0044, alaeX: 0.0118, cheek: 0.002, jawAngle: 0.0003, chin: 0.0022, brow: 0.0003, smileLines: 0,
    mouthW: 0.0215, lipUH: 0.0052, lipLH: 0.0064, lipUD: 0.0034, lipLD: 0.0042, browArch: 0.0012, browThick: 0.0019, browTail: 0.0006,
    bridge: 0.45, socket: 0.004, temple: 0.0008, babyCheek: 0.0065, tipRound: 0.0036, cornerDip: 0.0002, nostril: 0.6, lipTone: 0.62,
  },
  // Baby: a small button nose with almost no bridge, shallow eye sockets and no brow ridge, round full cheeks
  // low on the face, a small soft chin, a small mouth with a full lower lip.
  baby: {
    nose: 0.0072, noseW: 0.95, alae: 0.0038, alaeX: 0.0106, cheek: 0.001, jawAngle: 0, chin: 0.0016, brow: 0, smileLines: 0,
    mouthW: 0.0185, lipUH: 0.0058, lipLH: 0.0074, lipUD: 0.0038, lipLD: 0.0054, browArch: 0.0008, browThick: 0.0012, browTail: 0.0004,
    bridge: 0.3, socket: 0.0032, temple: 0, babyCheek: 0.0065, tipRound: 0.0034, cornerDip: 0.0, nostril: 0.5, lipTone: 0.55,
  },
};
const HAIR = {
  male: { colour: '#120d0b', front: 0.166, temple: 0.152, side: 0.096, nape: 0.04, top: 0.0062, sides: 0.0012 },
  female: { colour: '#130e0c', front: 0.17, temple: 0.158, side: 0.108, nape: 0.048, top: 0.0055, sides: 0.0045 },
  child: { colour: '#0f0b0a', front: 0.17, temple: 0.156, side: 0.112, nape: 0.05, top: 0.0045, sides: 0.0012 },
  baby: { colour: '#120d0b', front: 0.168, temple: 0.158, side: 0.122, nape: 0.07, top: 0.0016, sides: 0.0004 },
};

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const g = (dx, dy, sx, sy) => Math.exp(-((dx / sx) ** 2 + (dy / sy) ** 2));
const cat = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
const MOUTH_Y = 0.0495, HINGE = [0.085, -0.005]; // line between the lips at the middle; jaw hinge (y, z), just in front of the ear
const EYE = { x: 0.0315, y: 0.111 };
const Y0 = -0.004, Y1 = 0.2095;

// The line between the lips: level in the middle, dipping slightly toward the corners.
let CORNER_DIP = 0.0013;   // set per head in createHead (a baby's mouth corners do not turn down)
const mouthLine = (ax, W) => { const k = Math.min(1, ax / W); return MOUTH_Y - CORNER_DIP * k * k; };
// Where the red of the lips ends above (yu) and below (yl), with a cupid's bow on the upper lip.
function lipBorders(ax, F) {
  const W = F.mouthW, k = Math.min(1, ax / W), ym = mouthLine(ax, W);
  let yu = ym + F.lipUH * (1 - Math.pow(k, 1.8));
  yu += 0.001 * Math.exp(-(((ax - 0.0062) / 0.0034) ** 2)) - 0.0011 * Math.exp(-((ax / 0.0026) ** 2));
  const yl = ym - F.lipLH * (1 - Math.pow(k, 2.2));
  return { ym, yu, yl, cf: smooth((W * 1.03 - ax) / (W * 0.28)) };
}
// Cross-section of each lip, from the mouth line (t = 0) to the edge of the red (t = 1) and beyond into the skin.
function upperProfile(t) {
  if (t <= 0) return 0;
  if (t < 0.45) return 0.35 + 0.65 * Math.sin((Math.PI / 2) * (t / 0.45));
  if (t <= 1) return 1 - 0.35 * Math.pow((t - 0.45) / 0.55, 1.5);
  return 0.65 * (1 - smooth((t - 1) / 1.3));
}
function lowerProfile(t) {
  if (t <= 0) return 0;
  if (t < 0.5) return 0.3 + 0.7 * Math.sin((Math.PI / 2) * (t / 0.5));
  if (t <= 1) return 1 - 0.45 * Math.pow((t - 0.5) / 0.5, 1.4);
  return 0.55 * (1 - smooth((t - 1) / 0.9));
}

function makeShape(build) {
  const P = PROFILES[build] || PROFILES.male, F = FEATURES[build] || FEATURES.male;
  const warp = build === 'baby' ? BABY_WARP : build === 'child' ? CHILD_WARP : null;
  function ring(y) {
    const n = P.length;
    let i = 0;
    while (i < n - 2 && y > P[i + 1][0]) i++;
    const r0 = P[Math.max(0, i - 1)], r1 = P[i], r2 = P[i + 1], r3 = P[Math.min(n - 1, i + 2)];
    const t = Math.max(0, Math.min(1, (y - r1[0]) / (r2[0] - r1[0])));
    return { a: cat(r0[1], r1[1], r2[1], r3[1], t), b: cat(r0[2], r1[2], r2[2], r3[2], t), cb: cat(r0[3], r1[3], r2[3], r3[3], t) };
  }
  // Outward displacement of the face features at a point of the plain outline.
  function features(x, y, sinp) {
    const front = smooth((sinp - 0.35) / 0.4), frontish = smooth((sinp + 0.25) / 0.55), ax = Math.abs(x);
    // Nose: bridge rising from between the eyes to a rounded tip, wide soft wings.
    const up = smooth((0.123 - y) / 0.042), down = smooth((y - 0.066) / 0.0165);
    const sx = (0.0052 + 0.0058 * smooth((0.115 - y) / 0.034)) * F.noseW;
    // bridge < 1 flattens the upper part of the nose (a baby's nose has almost no bridge).
    const bridge = 1 - (1 - (F.bridge ?? 1)) * smooth((y - 0.084) / 0.022);
    let d = F.nose * up * down * bridge * Math.exp(-((x / sx) ** 2));
    d += (F.tipRound ?? 0.0026) * g(x, y - 0.0828, 0.0085 * F.noseW, 0.0075);
    d += F.alae * g(ax - F.alaeX, y - 0.0772, 0.0058, 0.0052);
    d += 0.0016 * g(x, y - 0.12, 0.011, 0.009);                       // between the brows
    // Eyes sit in sockets under a brow ridge; cheekbones below and to the side.
    d -= (F.socket ?? 0.0068) * g(ax - EYE.x, y - EYE.y, 0.016, 0.0115);
    d += F.brow * g(ax - 0.03, y - 0.1295, 0.021, 0.0062);
    d -= (F.temple ?? 0.0022) * g(ax - 0.068, y - 0.132, 0.012, 0.016);              // temples
    d *= front;
    let side = F.cheek * g(ax - 0.05, y - 0.0915, 0.017, 0.0135);
    side += (F.babyCheek || 0) * g(ax - 0.036, y - 0.056, 0.024, 0.026) * smooth((sinp - 0.1) / 0.5);   // a baby's full round cheeks, low and toward the front
    side += F.jawAngle * g(ax - 0.06, y - 0.03, 0.012, 0.016);
    // Mouth area pushed forward, groove above the upper lip, crease above the chin, chin.
    let m = 0.0055 * g(x, y - 0.052, 0.027, 0.02);
    m -= 0.0011 * g(x, y - 0.0645, 0.0027, 0.0045);
    m -= 0.0024 * g(x, y - 0.0345, 0.016, 0.0045);
    m += F.chin * g(x, y - 0.0165, 0.0155, 0.011);
    m -= F.smileLines * g(ax - 0.026 - (0.077 - y) * 0.25, y - 0.064, 0.003, 0.013) * smooth((y - 0.045) / 0.01);
    // Lips: the upper lip turns out over the lower one; both are fullest just inside the edge of the red.
    const L = lipBorders(ax, F);
    let lip = y >= L.ym
      ? F.lipUD * upperProfile((y - L.ym) / Math.max(1e-4, L.yu - L.ym))
      : F.lipLD * lowerProfile((L.ym - y) / Math.max(1e-4, L.ym - L.yl));
    lip *= L.cf;
    lip -= 0.0012 * Math.exp(-(((y - L.ym) / 0.0006) ** 2)) * smooth((F.mouthW - ax) / 0.004);   // the line between the lips
    lip -= 0.0012 * g(ax - F.mouthW, y - L.ym, 0.003, 0.003);                                     // mouth corners
    return d + side * frontish + (m + lip) * front;
  }
  // A point of the head surface. phi: 0 = figure's left, pi/2 = face, -pi/2 = back.
  function point(phi, y, out = [0, 0, 0]) {
    const r = ring(y), c = Math.cos(phi), s = Math.sin(phi);
    const x0 = r.a * c, z0 = r.cb + r.b * s;
    let nx = c / r.a, nz = s / r.b;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    const d = features(x0, y, s);
    out[0] = x0 + nx * d; out[1] = y; out[2] = z0 + nz * d;
    return warp ? warp(out) : out;
  }
  // Depth of the face surface at (x, y), front side.
  function surfZ(x, y) {
    const r = ring(y);
    const phi = Math.acos(Math.max(-1, Math.min(1, x / r.a)));
    return point(phi, y)[2];
  }
  return { ring, point, surfZ, F, warp };
}

// A point on the plain head surface (no expression), for things attached to the head such as braids.
export function headPoint(build, phi, y) { return makeShape(build).point(phi, y); }

// Move a point of the head surface for the current face. below: the point belongs to the lower lip side of the mouth.
function deform(p, f, below, F, out) {
  let x = p[0], y = p[1], z = p[2];
  const ax = Math.abs(x), sx = x < 0 ? -1 : 1, front = smooth((p[2] - 0.02) / 0.04);
  const W = F.mouthW, ym = mouthLine(ax, W);
  // Brows lift the forehead skin above them (the painted eyebrows move with it); closing the eyes lowers them a little.
  for (const m of [1, -1]) {
    const raise = m > 0 ? f.browL : f.browR, close = m > 0 ? f.eyeL : f.eyeR;
    if (raise) y += raise * 0.0085 * g(x - m * 0.032, p[1] - 0.131, 0.024, 0.016) * front;
    if (close) y -= close * 0.001 * g(x - m * 0.032, p[1] - 0.128, 0.02, 0.008) * front;
  }
  // Nose wrinkle: tip and wings draw up, wings widen, inner brows come down.
  if (f.noseWrinkle) {
    const nw = f.noseWrinkle;
    y += nw * 0.0028 * g(x, p[1] - 0.088, 0.016, 0.014) * front;
    x += sx * nw * 0.0016 * g(ax - 0.0135, p[1] - 0.0775, 0.008, 0.007) * front;
    y -= nw * 0.0035 * g(ax - 0.014, p[1] - 0.127, 0.012, 0.01) * front;
  }
  // Smile: the mouth corners go up, out and back; the cheeks rise; the upper lip lifts a little.
  for (const m of [1, -1]) {
    const sm = m > 0 ? f.smileL : f.smileR;
    if (!sm) continue;
    const wc = g(x - m * W, p[1] - ym, 0.011, 0.012) * front;
    y += sm * 0.0062 * wc; x += m * sm * 0.0022 * wc; z -= sm * 0.0018 * wc;
    const wk = g(x - m * 0.038, p[1] - 0.078, 0.016, 0.014) * front;
    y += sm * 0.0022 * wk; z += sm * 0.0012 * wk;
    y += sm * 0.0012 * g(x - m * 0.012, p[1] - ym - 0.003, 0.012, 0.006) * front;
  }
  // Grin (children's resting smile): the mouth corners pull further out and up, and the upper lip lifts off the
  // teeth, giving the wide open smile of a happy child. Combine with smile and a little jawOpen.
  if (f.grin) {
    for (const m of [1, -1]) {
      const wc = g(x - m * W * 0.95, p[1] - ym, 0.01, 0.011) * front;
      x += m * f.grin * 0.0034 * wc; y += f.grin * 0.0032 * wc; z -= f.grin * 0.0012 * wc;
    }
    if (!below) y += f.grin * 0.0016 * g(x, p[1] - ym - 0.0035, W * 0.85, 0.0045) * front;
    // Smiling stretches the lips thin and flat against the teeth.
    const lipBand = smooth((W * 1.1 - ax) / (W * 0.35)) * Math.exp(-(((p[1] - ym) / 0.009) ** 2)) * front;
    z -= f.grin * 0.0016 * lipBand;
    y -= (p[1] - ym) * 0.22 * Math.min(1, f.grin) * lipBand;
  }
  // Pucker: the lips gather toward the middle and push forward.
  if (f.pucker) {
    const pz = smooth((W * 1.45 - ax) / (W * 0.6)) * Math.exp(-(((p[1] - ym) / 0.012) ** 2)) * front;
    x -= x * 0.4 * f.pucker * pz;
    z += 0.0085 * f.pucker * pz;
  }
  // Lips pressed: they roll in slightly and close toward the line.
  if (f.lipsTight) {
    const band = smooth((W * 1.05 - ax) / (W * 0.3)) * Math.exp(-(((p[1] - ym) / 0.009) ** 2)) * front;
    z -= f.lipsTight * 0.0016 * band;
    y -= (p[1] - ym) * 0.3 * f.lipsTight * band;
  }
  // Jaw: the lower face swings about the hinge and can glide sideways. The lower lip goes with it, the upper lip stays.
  const wj = smooth((0.074 - p[1]) / 0.036) * smooth((p[2] + 0.012) / 0.04);
  const lz = smooth((W * 1.15 - ax) / (W * 0.3)) * Math.exp(-(((p[1] - ym) / 0.013) ** 2)) * front;
  const jw = below ? wj + (1 - wj) * lz : wj * (1 - lz);
  if (jw > 0 && (f.jawOpen || f.jawSide)) {
    const th = f.jawOpen * 0.46 * jw, c = Math.cos(th), s = Math.sin(th);
    const dy = y - HINGE[0], dz = z - HINGE[1];
    y = HINGE[0] + dy * c - dz * s;
    z = HINGE[1] + dy * s + dz * c;
    x += f.jawSide * 0.017 * jw;
  }
  // Cheeks puff outward; a pucker draws them in.
  for (const m of [1, -1]) {
    const puff = (m > 0 ? f.cheekL : f.cheekR) * 0.021 - f.pucker * 0.003;
    if (!puff) continue;
    const d2 = (p[0] - m * 0.05) ** 2 + (p[1] - 0.062) ** 2 + (p[2] - 0.058) ** 2;
    const w = Math.exp(-d2 / (0.03 * 0.03));
    const l = Math.hypot(p[0], p[2] - 0.01) || 1;
    x += (p[0] / l) * puff * w;
    z += ((p[2] - 0.01) / l) * puff * w;
  }
  out[0] = x; out[1] = y; out[2] = z;
  return out;
}

export function createHead(THREE, M, { build = 'male' } = {}) {
  const myDip = (FEATURES[build] || FEATURES.male).cornerDip ?? 0.0013;
  CORNER_DIP = myDip;
  const shape = makeShape(build), F = shape.F, H = HAIR[build] || HAIR.male, female = build === 'female';
  const bearded = build === 'male', kid = build === 'child' || build === 'baby';
  const babyBuild = build === 'baby';
  const surfZ = shape.surfZ;
  const group = new THREE.Group();
  const add = (geo, material, parent = group) => {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const sphere = new THREE.SphereGeometry(1, 32, 22);
  const blob = (material, pos, scl, parent) => {
    const m = add(sphere, material, parent);
    m.position.set(...pos);
    m.scale.set(...scl);
    return m;
  };
  const owned = [];   // materials and textures created here, for dispose()
  const own = (x) => { owned.push(x); return x; };
  const wrinkleMat = () => own(new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.9, transparent: true, opacity: 0, depthWrite: false }));

  // ---- The head surface: a grid around the head (columns) and up it (rows) ----
  // Rows are spaced about 1.3 mm apart and the row at the mouth is doubled: the lower copy belongs to the
  // lower lip, the upper copy to the upper lip. Between them, across the width of the mouth, there are no
  // triangles, so the mouth can open. Near the mouth the rows bend to follow the line between the lips.
  const NS = 240;
  const rowsBelow = Math.round((MOUTH_Y - Y0) / 0.00135), rowsAbove = Math.round((Y1 - MOUTH_Y) / 0.00135);
  const ROWS = [];
  for (let j = 0; j <= rowsBelow; j++) ROWS.push({ y: Y0 + ((MOUTH_Y - Y0) * j) / rowsBelow, lower: j === rowsBelow });
  for (let j = 0; j <= rowsAbove; j++) ROWS.push({ y: MOUTH_Y + ((Y1 - MOUTH_Y) * j) / rowsAbove, lower: false });
  const SEAM = rowsBelow;   // rows SEAM (lower lip) and SEAM + 1 (upper lip) sit on the same line
  const NR = ROWS.length - 1, cols = NS + 1;
  const phiOf = (i) => -Math.PI / 2 + (2 * Math.PI * i) / NS;
  const xAtMouth = (i) => shape.ring(MOUTH_Y).a * Math.cos(phiOf(i));
  const isMouthCol = (i) => Math.sin(phiOf(i)) > 0.5 && Math.abs(xAtMouth(i)) < F.mouthW * 0.985;
  const mouthCols = [];
  for (let i = 0; i <= NS; i++) if (isMouthCol(i)) mouthCols.push(i);
  mouthCols.unshift(mouthCols[0] - 1);
  mouthCols.push(mouthCols[mouthCols.length - 1] + 1);
  // Bend rows near the mouth so the doubled row lies exactly on the line between the lips.
  const warp = (ylin, x, sinp) => ylin + (mouthLine(Math.abs(x), F.mouthW) - MOUTH_Y) * Math.exp(-(((ylin - MOUTH_Y) / 0.011) ** 2)) * smooth((sinp - 0.2) / 0.3);

  function grid(offset) {
    const V = cols * (NR + 1) + 2;
    const pos = new Float32Array(V * 3), uv = new Float32Array(V * 2), lowerFlag = new Uint8Array(V), p = [0, 0, 0];
    for (let j = 0; j <= NR; j++) {
      for (let i = 0; i <= NS; i++) {
        const phi = phiOf(i), o = j * cols + i, sinp = Math.sin(phi);
        const ylin = ROWS[j].y, y = warp(ylin, shape.ring(ylin).a * Math.cos(phi), sinp);
        shape.point(phi, y, p);
        if (offset) {
          const t = offset(phi, y);
          const r = shape.ring(y), nx = Math.cos(phi) / r.a, nz = Math.sin(phi) / r.b, nl = Math.hypot(nx, nz);
          const top = smooth((y - 0.17) / 0.04);   // near the crown the surface faces up
          p[0] += (nx / nl) * t * (1 - top); p[2] += (nz / nl) * t * (1 - top); p[1] += t * (0.25 + 0.75 * top) * smooth((y - 0.12) / 0.06);
        }
        pos.set(p, o * 3);
        uv.set([i / NS, (y - Y0) / (Y1 - Y0)], o * 2);
        lowerFlag[o] = ROWS[j].lower ? 1 : 0;
      }
    }
    const top = V - 1, bot = V - 2;
    const wp = (q) => (shape.warp ? shape.warp(q) : q);
    pos.set(wp([0, Y1 + (offset ? offset(0, Y1) : 0) + 0.0015, -0.005]), top * 3); uv.set([0.5, 1], top * 2);
    pos.set(wp([0, Y0 - 0.001, 0.05]), bot * 3); uv.set([0.5, 0], bot * 2);
    const idx = [];
    for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) {
      if (j === SEAM && isMouthCol(i) && isMouthCol(i + 1)) continue;   // the opening between the lips
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    for (let i = 0; i < NS; i++) { idx.push(bot, i, i + 1); const s0 = NR * cols; idx.push(top, s0 + i + 1, s0 + i); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.userData.lowerFlag = lowerFlag;
    return geo;
  }
  // computeVertexNormals leaves a crease where the grid wraps round (back of the head): average it out.
  function normals(geo) {
    geo.computeVertexNormals();
    const n = geo.attributes.normal.array;
    for (let j = 0; j <= NR; j++) {
      const a = (j * cols) * 3, b = (j * cols + NS) * 3;
      for (let k = 0; k < 3; k++) { const v = (n[a + k] + n[b + k]) / 2; n[a + k] = v; n[b + k] = v; }
    }
    // Along the closed mouth both lip rows share one normal, so the closed lips meet without a bright line.
    if (geo.userData.lowerFlag) {
      const p = geo.attributes.position.array;
      for (const i of mouthCols) {
        const a = SEAM * cols + i, b = (SEAM + 1) * cols + i;
        const gap = p[b * 3 + 1] - p[a * 3 + 1];
        const k = 1 - smooth(gap / 0.0015);
        if (k <= 0) continue;
        for (let c = 0; c < 3; c++) {
          const v = (n[a * 3 + c] + n[b * 3 + c]) / 2;
          n[a * 3 + c] += (v - n[a * 3 + c]) * k; n[b * 3 + c] += (v - n[b * 3 + c]) * k;
        }
      }
    }
    geo.attributes.normal.needsUpdate = true;
  }

  // ---- Painted skin: colour, roughness, hairline, beard, eyebrows and lips (repainted when the skin tone changes) ----
  const TW = 2048, TH = 1024;
  const canvasTex = (srgb) => {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const t = own(new THREE.CanvasTexture(c));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { c, t };
  };
  const skinT = canvasTex(true), roughT = canvasTex(false), hairT = canvasTex(true);

  // Hairline height around the head. delta: angle from the middle of the face (0) to the back (pi).
  function hairline(delta) {
    // A baby's hairline is one soft curve round the head, without temple corners.
    if (build === 'baby') return H.front + (H.nape - H.front) * smooth(delta / Math.PI) - 0.012 * Math.sin(delta);
    const k = [[0, H.front], [0.42, H.front - 0.002], [0.72, H.temple], [1.1, H.side + 0.03], [1.34, H.side], [1.62, H.side - 0.004], [2.05, H.side - 0.026], [2.6, H.nape + 0.006], [Math.PI, H.nape]];
    let i = 0;
    while (i < k.length - 2 && delta > k[i + 1][0]) i++;
    const t = smooth((delta - k[i][0]) / (k[i + 1][0] - k[i][0]));
    return k[i][1] + (k[i + 1][1] - k[i][1]) * t;
  }
  // Beard (man only): moustache, chin and a short beard along the jaw to the sideburns. 0..1.
  function beard(x, y, delta, L) {
    if (!bearded) return 0;
    const ax = Math.abs(x), front = smooth((0.75 - delta) / 0.2);
    // Moustache: from just above the upper lip, thinner toward the corners, lighter at the groove under the nose.
    const lo = L.yu + 0.0009, hi = lo + 0.0056 - 0.0024 * Math.min(1, ax / F.mouthW);
    let must = smooth((0.027 - ax) / 0.004) * smooth((y - lo) / 0.0012) * smooth((hi - y) / 0.0016) * front;
    must *= 1 - 0.35 * g(x, 0, 0.0025, 1);
    // Chin and a short beard along the jaw to the sideburns; cheeks stay clear above a line from the mouth corner to the ear.
    // Short beard: full on the chin and along the jaw line, fading to light stubble up the cheeks, with no hard edge.
    const topLine = 0.03 + 0.026 * smooth((delta - 0.4) / 1.0);
    const jaw = smooth((topLine - y) / 0.03) * smooth((1.55 - delta) / 0.25) * (1 - 0.5 * smooth((delta - 0.7) / 0.6));
    const lipGap = 1 - smooth((F.mouthW + 0.004 - ax) / 0.004) * smooth((y - L.yl + 0.0015) / 0.002) * smooth((L.yu + 0.0008 - y) / 0.0015);
    const corners = smooth((0.042 - ax) / 0.012) * smooth((y - 0.026) / 0.012) * smooth((0.06 - y) / 0.012) * smooth((ax - F.mouthW + 0.002) / 0.008);
    const sideburn = 0.75 * smooth((delta - 1.22) / 0.2) * smooth((1.62 - delta) / 0.1) * smooth((H.side + 0.01 - y) / 0.012);
    return Math.min(1, must + Math.max(jaw * lipGap, corners * 0.32) + sideburn);
  }
  // Eyebrows: a gentle rise from a blunt inner end to a soft high point about two-thirds along, then a short tapering tail.
  function brow(x, y, nz) {
    const ax = Math.abs(x), t = (ax - 0.0105) / 0.041;
    if (t < -0.1 || t > 1.08) return 0;
    const tc = Math.max(0, Math.min(1, t));
    const rise = tc < 0.64 ? F.browArch * Math.sin((Math.PI / 2) * (tc / 0.64)) : F.browArch * (0.3 + 0.7 * Math.cos((Math.PI / 2) * ((tc - 0.64) / 0.36)));
    const yc = 0.1268 + rise - 0.0006 * tc;
    const half = F.browThick + (F.browTail - F.browThick) * Math.pow(tc, 1.1);
    const lowE = yc - half * 0.5, highE = yc + half * 0.75;
    const edge = smooth((y - lowE) / 0.0005) * smooth((highE - y) / 0.0007);
    const ends = smooth((t + 0.08) / 0.07) * smooth((1.06 - t) / 0.1);
    return edge * ends * (0.72 + 0.28 * nz) * (0.86 + 0.14 * (1 - tc));
  }

  // Seeded noise so the painted texture is the same every time.
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const noise = new Float32Array(TW * TH);
  for (let i = 0; i < noise.length; i++) noise[i] = rnd();

  const hairRGB = new THREE.Color(H.colour);
  function paint(skinColor) {
    CORNER_DIP = myDip;
    const sk = { r: 0, g: 0, b: 0 };
    skinColor.getRGB(sk, THREE.SRGBColorSpace);
    const hr = { r: 0, g: 0, b: 0 };
    hairRGB.getRGB(hr, THREE.SRGBColorSpace);
    const lum = 0.3 * sk.r + 0.59 * sk.g + 0.11 * sk.b;
    // Lip colours: darker and cooler than the skin, pinker on lighter skin; the inside of the lower lip is lighter.
    const pinkMix = 0.06 + 0.42 * lum * lum;
    let lipC = [sk.r * 0.6 + 0.01, sk.g * 0.48, sk.b * 0.55].map((v, k) => v + ([0.7, 0.4, 0.42][k] - v) * pinkMix);
    if (F.lipTone) lipC = lipC.map((v, k) => v + ([sk.r * 0.86, sk.g * 0.7, sk.b * 0.72][k] - v) * F.lipTone);   // a baby's lips are close to the skin colour
    const lipIn = lipC.map((v, k) => v + ([0.62, 0.36, 0.38][k] - v) * 0.3);
    const ctx = skinT.c.getContext('2d'), img = ctx.createImageData(TW, TH), d = img.data;
    const rctx = roughT.c.getContext('2d'), rimg = rctx.createImageData(TW, TH), rd = rimg.data;
    const hctx = hairT.c.getContext('2d'), himg = hctx.createImageData(TW, TH), hd = himg.data;
    for (let py = 0; py < TH; py++) {
      const y = Y0 + (1 - (py + 0.5) / TH) * (Y1 - Y0), r = shape.ring(y);
      for (let px = 0; px < TW; px++) {
        const phi = -Math.PI / 2 + 2 * Math.PI * ((px + 0.5) / TW);
        const c = Math.cos(phi), s = Math.sin(phi), x = r.a * c;
        let delta = Math.abs(phi - Math.PI / 2);
        if (delta > Math.PI) delta = 2 * Math.PI - delta;
        const ax = Math.abs(x), front = smooth((s - 0.3) / 0.4), nz = noise[py * TW + px];
        const o = (py * TW + px) * 4;
        let R = sk.r, G = sk.g, B = sk.b, rough = build === 'baby' ? 0.58 : 0.5;
        if (front > 0) {
          const L = lipBorders(ax, F);
          // Shading: eye sockets, eyelid crease, nostrils, around the mouth.
          const baby = build === 'baby' ? 0.35 : kid ? 0.55 : 1;
          let k = 1 - 0.13 * baby * g(ax - EYE.x, y - EYE.y - 0.002, 0.019, 0.013) * front;
          const crease = EYE.y + 0.0102 - 0.004 * ((ax - EYE.x) / 0.014) ** 2;
          k -= 0.12 * baby * Math.exp(-(((y - crease) / 0.0008) ** 2)) * g(ax - EYE.x, 0, 0.013, 1) * front;
          k -= (F.nostril ?? 0.8) * g(ax - 0.0078, y - 0.0738, 0.0029, 0.0017) * front;
          k -= (build === 'baby' ? 0.015 : 0.05) * g(x, y - 0.052, 0.03, 0.022) * front;
          R *= k; G *= k; B *= k;
          R *= 1 + 0.04 * g(ax - 0.045, y - 0.082, 0.02, 0.02) * front;
          // Lips.
          const lipM = smooth((L.yu - y) / 0.0007) * smooth((y - L.yl) / 0.0007) * smooth((F.mouthW - ax) / 0.003) * front;
          if (lipM > 0) {
            const inner = y < L.ym ? Math.exp(-(((y - L.ym) / 0.0024) ** 2)) : 0.3 * Math.exp(-(((y - L.ym) / 0.0016) ** 2));
            const lr = lipC[0] + (lipIn[0] - lipC[0]) * inner, lg = lipC[1] + (lipIn[1] - lipC[1]) * inner, lb = lipC[2] + (lipIn[2] - lipC[2]) * inner;
            const shade = (y > L.ym ? 0.93 : 1) * (0.97 + 0.06 * nz);   // upper lip slightly darker, fine texture
            R += (lr * shade - R) * lipM; G += (lg * shade - G) * lipM; B += (lb * shade - B) * lipM;
            rough += (0.44 - rough) * lipM;
          }
          const line = Math.exp(-(((y - L.ym) / 0.0005) ** 2)) * smooth((F.mouthW + 0.002 - ax) / 0.004) * front;
          const ld = build === 'baby' ? 0.3 : 0.55;
          R *= 1 - ld * line; G *= 1 - ld * line; B *= 1 - ld * line;
          // Eyebrows.
          const bw = brow(x, y, nz) * front;
          if (bw > 0) { const a = bw * (build === 'baby' ? 0.22 : kid ? 0.55 : 0.93); R += (hr.r - R) * a; G += (hr.g - G) * a; B += (hr.b - B) * a; rough += (0.85 - rough) * bw; }
        }
        // Beard and stubble (painted outside the front-only block so it fades round the jaw instead of stopping at a hard line).
        if (bearded) {
          const bd = beard(x, y, delta, lipBorders(ax, F)) * (0.38 + 0.5 * nz) * 0.88;
          if (bd > 0) { R += (hr.r - R) * bd; G += (hr.g - G) * bd; B += (hr.b - B) * bd; rough += (0.85 - rough) * bd; }
        }
        // Under the jaw is in shade; fine skin grain everywhere.
        const kk = build === 'baby' ? 1 - 0.05 * smooth((0.02 - y) / 0.022) : (1 - 0.12 * smooth((0.02 - y) / 0.022)) * (1 + 0.025 * (nz - 0.5));   // a baby's skin is even, with no grain
        R *= kk; G *= kk; B *= kk;
        // Hair painted on the skin (short hair and the faded edges of the hairline).
        const hl = hairline(delta);
        let h = smooth((y - hl) / (build === 'baby' ? 0.016 : kid ? 0.008 : 0.006));   // a child's hairline is soft
        if (!female && !kid) h *= 0.62 + 0.38 * smooth((y - 0.115) / 0.04);   // shorter at the sides (a fade)
        if (build === 'baby') h *= 0.8 + 0.2 * nz;
        if (kid) {
          // Tight coils: a fine pattern of small dark and light spots over the hair.
          const coil = Math.sin(delta * 230 + Math.sin(y * 900) * 2.2) * Math.sin(y * 1500 + Math.sin(delta * 140) * 2.2);
          h = Math.min(1, h * (1.05 + 0.12 * coil));
          if (h > 0.3) { const dk = 0.66 + 0.34 * coil; R *= dk; G *= dk; B *= dk; rough = 0.95; }
        }
        h *= 0.7 + 0.3 * nz;
        if (h > 0) { R += (hr.r - R) * h; G += (hr.g - G) * h; B += (hr.b - B) * h; rough += (0.9 - rough) * h; }
        d[o] = Math.max(0, Math.min(255, R * 255)); d[o + 1] = Math.max(0, Math.min(255, G * 255)); d[o + 2] = Math.max(0, Math.min(255, B * 255)); d[o + 3] = 255;
        const rv = Math.round(Math.max(0, Math.min(1, rough)) * 255);
        rd[o] = rv; rd[o + 1] = rv; rd[o + 2] = rv; rd[o + 3] = 255;
        // Hair shell: covers the top with fine strand noise. Women: cornrows running front to back.
        const ha = smooth((y - hl - 0.004) / 0.004) * (female ? 1 : smooth((y - 0.128) / 0.008));
        let shade = 0.85 + 0.3 * nz;
        if (female) shade *= 0.55 + 0.6 * Math.pow(Math.abs(Math.sin((x / 0.0165) * Math.PI)), 0.5);
        hd[o] = Math.min(255, hr.r * 255 * shade + 6 * lum); hd[o + 1] = Math.min(255, hr.g * 255 * shade + 5 * lum); hd[o + 2] = Math.min(255, hr.b * 255 * shade + 5 * lum);
        hd[o + 3] = ha * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    rctx.putImageData(rimg, 0, 0);
    hctx.putImageData(himg, 0, 0);
    skinT.t.needsUpdate = true;
    roughT.t.needsUpdate = true;
    hairT.t.needsUpdate = true;
  }

  const headMat = own(new THREE.MeshPhysicalMaterial({
    map: skinT.t, roughnessMap: roughT.t, roughness: 1, metalness: 0, envMapIntensity: build === 'baby' ? 0.45 : 0.55,
    sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb59c'), clearcoat: 0.06, clearcoatRoughness: 0.55,
  }));
  const skullGeo = grid(null);
  const base = Float32Array.from(skullGeo.attributes.position.array);
  const lowerFlag = skullGeo.userData.lowerFlag;
  normals(skullGeo);
  add(skullGeo, headMat);

  // Hair volume: a shell over the top, thicker on the crown, thinning to nothing at the hairline. Women: raised cornrow rows.
  const shellT = (phi, y) => {
    const r = shape.ring(y), x = r.a * Math.cos(phi);
    let delta = Math.abs(phi - Math.PI / 2);
    if (delta > Math.PI) delta = 2 * Math.PI - delta;
    const edge = smooth((y - hairline(delta) - 0.004) / 0.014);
    let t = (H.sides + (H.top - H.sides) * smooth((y - 0.14) / 0.045)) * edge;
    if (build === 'baby') t *= smooth((y - hairline(delta) - 0.01) / 0.03);   // thin hair that fades out at its edge
    if (female) t += 0.0018 * edge * Math.pow(Math.abs(Math.sin((x / 0.0165) * Math.PI)), 0.5);
    return t;
  };
  // (The baby's fine hair is painted only: a raised shell would show a hard edge.)
  if (!kid) {
    const hairGeo = grid(shellT);
    normals(hairGeo);
    add(hairGeo, own(new THREE.MeshStandardMaterial({ map: hairT.t, alphaTest: 0.5, roughness: 0.92, metalness: 0 })));
  }

  // ---- Ears: a rim (helix), the body of the ear, and a lobe ----
  const earMat = own(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color('#ffb59c') }));
  for (const m of [1, -1]) {
    const ear = new THREE.Group();
    const r = shape.ring(0.102), ex0 = shape.warp ? shape.warp([r.a, 0.102, 0.004])[0] : r.a;
    ear.position.set(m * (ex0 - 0.003), 0.102, 0.004);
    ear.rotation.set(0, m * (kid ? 0.42 : 0.32), m * -0.05);
    if (kid) ear.scale.setScalar(babyBuild ? 1.05 : 1.12);
    group.add(ear);
    const path = [[0.0, -0.012, -0.004], [0.0, 0.004, 0.006], [0.0, 0.018, 0.004], [0.0, 0.026, -0.006], [0.0, 0.022, -0.016], [0.0, 0.006, -0.019], [0.0, -0.01, -0.013], [0.0, -0.022, -0.006]];
    const curve = new THREE.CatmullRomCurve3(path.map(([, y, z]) => new THREE.Vector3(m * 0.005, y, z)));
    add(new THREE.TubeGeometry(curve, 36, 0.0032, 10, false), earMat, ear);
    blob(earMat, [m * 0.0015, 0.002, -0.0065], [0.0038, 0.0225, 0.0135], ear);
    blob(earMat, [m * 0.004, -0.022, -0.004], [0.0045, 0.0075, 0.0062], ear);
    if (female) blob(own(new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.25, metalness: 0.9 })), [m * 0.0085, -0.024, -0.003], [0.0022, 0.0022, 0.0022], ear);
  }

  // ---- Thin lines on the skin (forehead and nose wrinkles), shown only during an expression ----
  const SEG = 8;
  function line(material, y, x0, x1, lift = 0.0006, r = 0.0009, n = 10) {
    const pos = new Float32Array((n + 1) * SEG * 3), idx = [];
    for (let j = 0; j <= n; j++) {
      const x = x0 + (x1 - x0) * (j / n), yy = y + 0.0015 * Math.sin((j / n) * Math.PI), z = surfZ(x, yy) + lift;
      const k = Math.sin((j / n) * Math.PI) ** 0.6;
      for (let i = 0; i < SEG; i++) { const ph = (i / SEG) * Math.PI * 2; pos.set([x, yy + r * k * Math.cos(ph), z + r * 0.6 * k * Math.sin(ph)], (j * SEG + i) * 3); }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < SEG; i++) { const a = j * SEG + i, b = j * SEG + ((i + 1) % SEG); idx.push(a, b, a + SEG, b, b + SEG, a + SEG); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = add(geo, material);
    mesh.castShadow = false;
  }

  // ---- Eyes: eyeball with iris and pupil set into the socket, lids that close, lashes ----
  const eyeWhite = own(new THREE.MeshPhysicalMaterial({ color: '#e2d8cb', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }));
  const irisMat = own(new THREE.MeshPhysicalMaterial({ color: '#3a2115', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }));
  const pupilMat = own(new THREE.MeshPhysicalMaterial({ color: '#070504', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }));
  const lidMat = own(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.5, sheen: 0.3, sheenColor: new THREE.Color('#ffb59c') }));
  const lashMat = own(new THREE.MeshStandardMaterial({ color: '#1a120f', roughness: 0.85 }));
  const eyes = {};
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    const ex = m * EYE.x, ey = EYE.y, R = (female ? 0.0128 : 0.0124) * (build === 'baby' ? 1.3 : kid ? 1.16 : 1);   // children's eyes are larger for the face
    const socket = new THREE.Group();
    socket.position.set(ex, ey, surfZ(ex, ey) - R + (build === 'baby' ? 0.0042 : kid ? 0.0038 : 0.0031));
    socket.scale.set(1.12, 0.98, 0.92);
    group.add(socket);
    blob(eyeWhite, [0, 0, 0], [R, R, R], socket);
    // The skin curves back toward the temple, so more of the eyeball shows on the outer side than the inner.
    // Find the middle of the visible part of the eyeball and turn the iris to it, so the pupil sits in the
    // centre of the eye opening and the gaze reads as straight ahead rather than cross-eyed.
    let cx = 0, cn = 0;
    for (let ia = 0; ia <= 40; ia++) for (let ib = 0; ib <= 20; ib++) {
      const th = -Math.PI / 2 + Math.PI * (ia / 40), pv = -0.35 + 0.7 * (ib / 20);
      const lx = R * Math.sin(th) * Math.cos(pv), ly = R * Math.sin(pv), lz = R * Math.cos(th) * Math.cos(pv);
      const wx = socket.position.x + lx * socket.scale.x, wy = socket.position.y + ly * socket.scale.y, wz = socket.position.z + lz * socket.scale.z;
      if (wz > surfZ(wx, wy)) { cx += lx; cn++; }
    }
    const look = new THREE.Group();
    look.rotation.y = cn ? Math.max(-0.5, Math.min(0.5, Math.asin(Math.max(-1, Math.min(1, cx / cn / R))))) : 0;
    socket.add(look);
    const ir = build === 'baby' ? 1.22 : kid ? 1.1 : 1;   // a baby shows more iris and less white
    blob(irisMat, [0, -0.0003, R - 0.0022 * ir], [0.0064 * ir, 0.0064 * ir, 0.0026], look);
    blob(pupilMat, [0, -0.0003, R - 0.0006], [0.0029 * ir, 0.0029 * ir, 0.0009], look);
    const upper = add(new THREE.SphereGeometry(R + 0.0007, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), lidMat, socket);
    const lash = add(new THREE.TorusGeometry(R + 0.0008, female ? 0.0006 : 0.00042, 6, 28, Math.PI), lashMat, upper);
    lash.rotation.x = Math.PI / 2;
    const lower = add(new THREE.SphereGeometry(R + 0.0006, 32, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat, socket);
    const wm = wrinkleMat();
    for (const y of [0.146, 0.1545, 0.163]) line(wm, y, m * 0.006, m * 0.048);
    eyes[s] = { upper, lower, wm, m, open: build === 'baby' ? -0.6 : kid ? -0.5 : -0.36 };   // a baby's eyes look wide open
  }
  const noseWm = wrinkleMat();
  for (const y of [0.106, 0.111]) line(noseWm, y, -0.009, 0.009, 0.0012, 0.0009, 8);

  // ---- Inside the mouth: built each frame from the two rows along the line between the lips ----
  const NM = mouthCols.length;
  function strip(material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NM * 2 * 3), 3));
    const idx = [];
    for (let j = 0; j < NM - 1; j++) { const a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    geo.setIndex(idx);
    const mesh = add(geo, material);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    return geo;
  }
  const inside = strip(own(new THREE.MeshBasicMaterial({ color: '#2b0e12', side: THREE.DoubleSide })));
  const teethMat = own(new THREE.MeshStandardMaterial({ color: '#d9d1c2', roughness: 0.4, side: THREE.DoubleSide }));
  const teethU = strip(teethMat), teethL = strip(teethMat);
  if (babyBuild) { teethMat.visible = false; }   // no teeth yet
  const tongue = blob(own(new THREE.MeshStandardMaterial({ color: '#8a3f47', roughness: 0.6 })), [0, 0, 0], [0.012, 0.005, 0.009]);

  const tmp = [0, 0, 0], tmp2 = [0, 0, 0];
  let last = '';

  function update(face) {
    CORNER_DIP = myDip;   // two heads on screen (caregiver and baby) each use their own mouth line
    const f = face || NEUTRAL_FACE;
    const key = JSON.stringify(f);
    if (key === last) return;
    last = key;

    // Skin surface.
    const pos = skullGeo.attributes.position.array;
    for (let v = 0, i = 0; i < base.length; i += 3, v++) {
      tmp[0] = base[i]; tmp[1] = base[i + 1]; tmp[2] = base[i + 2];
      const below = lowerFlag[v] === 1 || tmp[1] < mouthLine(Math.abs(tmp[0]), F.mouthW) - 1e-6;
      deform(tmp, f, below, F, tmp2);
      pos[i] = tmp2[0]; pos[i + 1] = tmp2[1]; pos[i + 2] = tmp2[2];
    }
    skullGeo.attributes.position.needsUpdate = true;
    normals(skullGeo);

    // Eyelids and expression lines.
    for (const s of ['L', 'R']) {
      const e = eyes[s], close = f['eye' + s], raise = f['brow' + s];
      e.upper.rotation.x = e.open - 0.2 * raise + (1.44 + 0.2 * raise) * close + 0.12 * f.noseWrinkle;
      e.lower.rotation.x = 0.5 - 0.16 * close - 0.14 * f.noseWrinkle - 0.1 * f['smile' + s];
      e.wm.opacity = 0.34 * raise;
    }
    noseWm.opacity = 0.4 * f.noseWrinkle;

    // Mouth interior: a dark recess between the lips, upper and lower teeth, and the tongue.
    const ip = inside.attributes.position.array, tu = teethU.attributes.position.array, tl = teethL.attributes.position.array;
    let maxGap = 0, cTop = null, cBot = null;
    mouthCols.forEach((i, k) => {
      const a = (SEAM + 1) * cols + i, b = SEAM * cols + i;
      const top = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]], bot = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]];
      const gap = Math.max(0, top[1] - bot[1]), ax = Math.abs(top[0]), mid = ax < F.mouthW * 0.82 ? 1 : 0;
      ip.set([top[0], top[1], top[2] - 0.0075, bot[0], bot[1], bot[2] - 0.0075], k * 6);
      // Teeth follow a curved arch set back from the lips, so they disappear behind the cheeks toward the corners.
      const arch = 0.0026 + 0.011 * (ax / F.mouthW) ** 2, tx = top[0] * 0.9, bx = bot[0] * 0.9;
      const hu = Math.min(gap * 0.36, 0.0048) * mid * smooth((F.mouthW * 0.7 - ax) / 0.006);
      tu.set([tx, top[1] + 0.0008, top[2] - arch, tx, top[1] - hu, top[2] - arch - 0.0008], k * 6);
      const hl = Math.min(gap * 0.22, 0.0028) * smooth((F.mouthW * 0.55 - ax) / 0.006);
      tl.set([bx, bot[1] - 0.0008, bot[2] - arch - 0.0006, bx, bot[1] + hl, bot[2] - arch - 0.0012], k * 6);
      if (gap > maxGap) { maxGap = gap; cTop = top; cBot = bot; }
    });
    inside.attributes.position.needsUpdate = true;
    teethU.attributes.position.needsUpdate = true;
    teethL.attributes.position.needsUpdate = true;
    teethU.computeVertexNormals(); teethL.computeVertexNormals();
    tongue.visible = maxGap > (kid ? 0.011 : 0.006);
    if (tongue.visible) {
      if (f.tongueUp > 0.5) tongue.position.set(cTop[0], cTop[1] - Math.min(maxGap * 0.42, 0.0055) - 0.004, cTop[2] - 0.006);
      else tongue.position.set(cBot[0], cBot[1] + 0.0025, cBot[2] - 0.008);
    }
  }

  update(NEUTRAL_FACE);
  return {
    group,
    update,
    setSkin(color) {
      paint(color);
      lidMat.color.copy(color).multiplyScalar(0.9);
      earMat.color.copy(color).multiplyScalar(0.97);
      const c = color.clone().multiplyScalar(0.45);
      for (const s of ['L', 'R']) eyes[s].wm.color.copy(c);
      noseWm.color.copy(c);
    },
    dispose() {
      group.traverse((o) => { if (o.geometry && o.geometry !== sphere) o.geometry.dispose(); });
      sphere.dispose();
      for (const x of owned) x.dispose();
    },
  };
}
