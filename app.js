// =========================================================================
// 1. CUBE CORE (Faithful port of cube.py)
// =========================================================================
const FACES = ["U", "R", "F", "D", "L", "B"];
const NORMALS = {
  U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1],
  D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1],
};
const FACE_OF = {};
for (const [f, n] of Object.entries(NORMALS)) FACE_OF[n.join(",")] = f;

function _dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function _cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function _turn(v, n) {
  const d = _dot(n, v);
  const c = _cross(n, v);
  return [n[0] * d - c[0], n[1] * d - c[1], n[2] * d - c[2]];
}

// ---- the 54 stickers ----
const STICKERS = [];
const STICKER_INDEX = new Map();
for (const x of [-1, 0, 1]) {
  for (const y of [-1, 0, 1]) {
    for (const z of [-1, 0, 1]) {
      const pos = [x, y, z];
      for (let axis = 0; axis < 3; axis++) {
        if (pos[axis] !== 0) {
          const n = [0, 0, 0];
          n[axis] = pos[axis];
          const idx = STICKERS.length;
          STICKERS.push({ pos, normal: n });
          STICKER_INDEX.set(`${pos.join(",")}|${n.join(",")}`, idx);
        }
      }
    }
  }
}

const CUBIES_MAP = new Map(); // posKey -> { pos, idxs } (ordered by axis x, y, z)
STICKERS.forEach(({ pos }, i) => {
  const key = pos.join(",");
  if (!CUBIES_MAP.has(key)) CUBIES_MAP.set(key, { pos, idxs: [] });
  CUBIES_MAP.get(key).idxs.push(i);
});
const CUBIES = Array.from(CUBIES_MAP.values());
const STICKER_TO_CUBIE = Array(54);
for (const cubie of CUBIES) {
  for (const idx of cubie.idxs) STICKER_TO_CUBIE[idx] = cubie;
}

// ---- moves ----
const _DEFS = {};
for (const [f, n] of Object.entries(NORMALS)) {
  _DEFS[f] = [n, [1]];
  _DEFS[f.toLowerCase()] = [n, [1, 0]];
}
_DEFS.M = [NORMALS.L, [0]];
_DEFS.E = [NORMALS.D, [0]];
_DEFS.S = [NORMALS.F, [0]];
_DEFS.x = [NORMALS.R, [-1, 0, 1]];
_DEFS.y = [NORMALS.U, [-1, 0, 1]];
_DEFS.z = [NORMALS.F, [-1, 0, 1]];

const PERMS = {};
for (const [name, [n, layers]] of Object.entries(_DEFS)) {
  const perm = Array.from({ length: 54 }, (_, i) => i);
  STICKERS.forEach(({ pos, normal }, i) => {
    if (layers.includes(_dot(pos, n))) {
      const np = _turn(pos, n);
      const nn = _turn(normal, n);
      perm[i] = STICKER_INDEX.get(`${np.join(",")}|${nn.join(",")}`);
    }
  });
  PERMS[name] = perm;
}

function parse(alg) {
  const out = [];
  const trimmed = (alg || "").trim();
  if (!trimmed) return out;
  for (const tok of trimmed.split(/\s+/)) {
    let base = tok[0];
    let rest = tok.slice(1);
    if (rest.startsWith("w")) {
      base = base.toLowerCase();
      rest = rest.slice(1);
    }
    if (!(base in PERMS)) {
      throw new Error(`unknown move '${tok}'`);
    }
    let k;
    if (rest === "") k = 1;
    else if (rest === "'") k = 3;
    else if (rest === "2" || rest === "2'" || rest === "'2") k = 2;
    else throw new Error(`unknown move '${tok}'`);
    out.push([base, k]);
  }
  return out;
}

function fmt(tokens) {
  const suffix = { 1: "", 2: "2", 3: "'" };
  return tokens.map(([n, k]) => n + suffix[k]).join(" ");
}

function invert(tokens) {
  const toks = typeof tokens === "string" ? parse(tokens) : tokens;
  return toks.slice().reverse().map(([n, k]) => [n, 4 - k]);
}

function scramble(n = 25) {
  const out = [];
  let last = null;
  for (let i = 0; i < n; i++) {
    const choices = FACES.filter(c => c !== last);
    const f = choices[Math.floor(Math.random() * choices.length)];
    last = f;
    out.push([f, 1 + Math.floor(Math.random() * 3)]);
  }
  return out;
}

// ---- facelet layout (standard URFDLB net, row by row) ----
const _VIEW = {
  U: [[0, 0, -1], [1, 0, 0]], R: [[0, 1, 0], [0, 0, -1]],
  F: [[0, 1, 0], [1, 0, 0]],  D: [[0, 0, 1], [1, 0, 0]],
  L: [[0, 1, 0], [0, 0, 1]],  B: [[0, 1, 0], [-1, 0, 0]],
};

function _face_grid(face) {
  const n = NORMALS[face];
  const [up, right] = _VIEW[face];
  const out = [];
  for (const r of [1, 0, -1]) {
    for (const c of [-1, 0, 1]) {
      const p = [
        n[0] + r * up[0] + c * right[0],
        n[1] + r * up[1] + c * right[1],
        n[2] + r * up[2] + c * right[2],
      ];
      out.push(STICKER_INDEX.get(`${p.join(",")}|${n.join(",")}`));
    }
  }
  return out;
}

const FACE_GRIDS = {};
for (const f of FACES) FACE_GRIDS[f] = _face_grid(f);
const FACELETS = FACES.flatMap(f => FACE_GRIDS[f]);

// ---- pieces, for validation ----
const HOME = new Map(); // sorted face letters -> home posKey
for (const { pos, idxs } of CUBIES) {
  if (idxs.length >= 2) {
    const key = idxs.map(i => FACE_OF[STICKERS[i].normal.join(",")]).sort().join("");
    HOME.set(key, pos.join(","));
  }
}

function _parity(perm) {
  const seen = new Set();
  let odd = false;
  for (let i = 0; i < perm.length; i++) {
    if (seen.has(i)) continue;
    let j = i;
    let len = 0;
    while (!seen.has(j)) {
      seen.add(j);
      j = perm[j];
      len++;
    }
    if (len % 2 === 0) odd = !odd;
  }
  return odd;
}

class Cube {
  constructor(stickers = null) {
    this.s = stickers !== null
      ? stickers.slice()
      : STICKERS.map(({ normal }) => FACE_OF[normal.join(",")]);
  }

  static blank(schemeMap = null) {
    const c = new Cube(Array(54).fill(null));
    for (const [f, n] of Object.entries(NORMALS)) {
      const idx = STICKER_INDEX.get(`${n.join(",")}|${n.join(",")}`);
      c.s[idx] = schemeMap ? schemeMap[f] : f;
    }
    return c;
  }

  static from_facelets(text) {
    const clean = text.replace(/\s+/g, "");
    if (clean.length !== 54) {
      throw new Error(`need 54 stickers, got ${clean.length}`);
    }
    const c = new Cube(Array(54).fill(null));
    for (let k = 0; k < 54; k++) {
      const ch = clean[k];
      c.s[FACELETS[k]] = (ch === "." || ch === "?") ? null : ch;
    }
    return c;
  }

  to_facelets() {
    return FACELETS.map(i => this.s[i] || ".").join("");
  }

  copy() {
    return new Cube(this.s);
  }

  paint(face, row, col, color) {
    this.s[FACE_GRIDS[face][row * 3 + col]] = color;
  }

  twistCorner(posKey, dir = 1) {
    const cubie = CUBIES_MAP.get(posKey);
    if (!cubie || cubie.idxs.length !== 3) return false;
    const { pos, idxs } = cubie;
    // Order matches clockwise orientation viewed from outside the corner
    const order = (pos[0] * pos[1] * pos[2] > 0) ? [1, 0, 2] : [1, 2, 0];
    const [a, b, c] = order.map(ax => idxs[ax]);
    const sa = this.s[a], sb = this.s[b], sc = this.s[c];
    if (dir >= 0) {
      this.s[b] = sa;
      this.s[c] = sb;
      this.s[a] = sc;
    } else {
      this.s[a] = sb;
      this.s[b] = sc;
      this.s[c] = sa;
    }
    return true;
  }

  flipEdge(posKey) {
    const cubie = CUBIES_MAP.get(posKey);
    if (!cubie || cubie.idxs.length !== 2) return false;
    const [i0, i1] = cubie.idxs;
    const tmp = this.s[i0];
    this.s[i0] = this.s[i1];
    this.s[i1] = tmp;
    return true;
  }

  apply(alg) {
    const tokens = typeof alg === "string" ? parse(alg) : alg;
    for (const [name, k] of tokens) {
      const perm = PERMS[name];
      for (let t = 0; t < k; t++) {
        const next = this.s.slice();
        for (let i = 0; i < 54; i++) {
          next[perm[i]] = this.s[i];
        }
        this.s = next;
      }
    }
    return this;
  }

  letters() {
    const scheme = new Map();
    for (const [f, n] of Object.entries(NORMALS)) {
      const idx = STICKER_INDEX.get(`${n.join(",")}|${n.join(",")}`);
      const col = this.s[idx];
      if (col === null) throw new Error(`the ${f} center is not painted`);
      if (scheme.has(col)) throw new Error(`two centers share the color '${col}'`);
      scheme.set(col, f);
    }
    const out = [];
    for (const col of this.s) {
      if (col !== null && !scheme.has(col)) {
        throw new Error(`color '${col}' does not match any center`);
      }
      out.push(col === null ? null : scheme.get(col));
    }
    return out;
  }

  is_solved() {
    const L = this.letters();
    return STICKERS.every(({ normal }, i) => L[i] === FACE_OF[normal.join(",")]);
  }

  validate() {
    let L;
    try {
      L = this.letters();
    } catch (e) {
      return [e.message];
    }
    const errors = [];
    const counts = new Map();
    for (const col of this.s) {
      if (col !== null) counts.set(col, (counts.get(col) || 0) + 1);
    }
    const over = Array.from(counts.entries())
      .filter(([, k]) => k > 9)
      .map(([col]) => String(col))
      .sort();
    if (over.length > 0) {
      errors.push(`more than 9 stickers of color: ${over.join(", ")}`);
    }
    if (this.s.includes(null)) return errors;

    const corners = [];
    const edges = [];
    const seen = new Set();
    for (const { pos, idxs } of CUBIES) {
      if (idxs.length < 2) continue;
      const ls = idxs.map(i => L[i]);
      const uniq = new Set(ls);
      const key = ls.slice().sort().join("");
      if (uniq.size !== ls.length || !HOME.has(key)) {
        errors.push(`impossible piece at (${pos.join(", ")}): [${ls.join(", ")}]`);
      } else if (seen.has(key)) {
        errors.push(`piece ${key} appears twice`);
      } else {
        seen.add(key);
        (idxs.length === 3 ? corners : edges).push({ pos, idxs, ls, key });
      }
    }
    if (errors.length > 0) return errors;

    let twist = 0;
    let flip = 0;
    for (const { pos, idxs, ls } of corners) {
      const j = ls.findIndex(l => l === "U" || l === "D");
      const n = STICKERS[idxs[j]].normal;
      const ax = n.findIndex(v => v !== 0);
      const order = (pos[0] * pos[1] * pos[2] > 0) ? [1, 0, 2] : [1, 2, 0];
      twist += order.indexOf(ax);
    }
    for (const { pos, idxs, ls } of edges) {
      let j = ls.findIndex(l => l === "U" || l === "D");
      if (j === -1) j = ls.findIndex(l => l === "F" || l === "B");
      const n = STICKERS[idxs[j]].normal;
      const ax = n.findIndex(v => v !== 0);
      if (ax !== (pos[1] !== 0 ? 1 : 2)) flip++;
    }
    if (twist % 3 !== 0) {
      errors.push("one corner needs twisting in place (corner twists don't add up)");
    }
    if (flip % 2 !== 0) {
      errors.push("one edge needs flipping in place (edge flips don't add up)");
    }

    const permOf = (group) => {
      const slot = new Map();
      group.forEach((g, idx) => slot.set(g.pos.join(","), idx));
      return group.map(g => slot.get(HOME.get(g.key)));
    };
    if (_parity(permOf(corners)) !== _parity(permOf(edges))) {
      errors.push("two pieces are swapped (corner and edge parity disagree)");
    }
    return errors;
  }

  toAsciiString() {
    const fl = this.to_facelets();
    const f = {};
    FACES.forEach((face, k) => { f[face] = fl.slice(9 * k, 9 * k + 9); });
    const row = (face, r) => f[face].slice(3 * r, 3 * r + 3);
    const lines = [];
    for (let r = 0; r < 3; r++) lines.push("    " + row("U", r));
    for (let r = 0; r < 3; r++) lines.push(["L", "F", "R", "B"].map(face => row(face, r)).join(" "));
    for (let r = 0; r < 3; r++) lines.push("    " + row("D", r));
    return lines.join("\n");
  }
}

// =========================================================================
// 2. ALGORITHM DATABASE (Faithful port of algs.py — 116 cases)
// =========================================================================
const CASES = [
  // ---- OLL (57) ----
  { set: "OLL", name: "Cross 1 (Sune)", algs: ["R U R' U R U2 R'"] },
  { set: "OLL", name: "Cross 2 (Anti-Sune)", algs: ["R U2 R' U' R U' R'"] },
  { set: "OLL", name: "Cross 3 (H)", algs: ["R U R' U R U' R' U R U2 R'"] },
  { set: "OLL", name: "Cross 4 (Pi)", algs: ["R U2 R2 U' R2 U' R2 U2 R"] },
  { set: "OLL", name: "Cross 5", algs: ["R U R D R' U' R D' R2"] },
  { set: "OLL", name: "Cross 6", algs: ["R2 D' R U' R' D R U R"] },
  { set: "OLL", name: "Cross 7 (Headlights)", algs: ["R2 D R' U2 R D' R' U2 R'"] },
  { set: "OLL", name: "T Shape 1", algs: ["F R U R' U' F'"] },
  { set: "OLL", name: "T Shape 2", algs: ["R U R' U' R' F R F'"] },
  { set: "OLL", name: "Block 1", algs: ["r U2 R' U' R U' r'"] },
  { set: "OLL", name: "Block 2", algs: ["r' U2 R U R' U r"] },
  { set: "OLL", name: "Edges Only 1", algs: ["r U R' U' M U R U' R'"] },
  { set: "OLL", name: "Edges Only 2", algs: ["R U R' U' M' U R U' r'"] },
  { set: "OLL", name: "Lightning 1", algs: ["r U R' U R U2 r'"] },
  { set: "OLL", name: "Lightning 2", algs: ["R' F' r U' r' F2 R"] },
  { set: "OLL", name: "Lightning 3", algs: ["r' R2 U R' U R U2 R' U M'"] },
  { set: "OLL", name: "Lightning 4", algs: ["r R2 U' R U' R' U2 R U' M"] },
  { set: "OLL", name: "Lightning 5", algs: ["f R' F' R U R U' R' S'"] },
  { set: "OLL", name: "Lightning 6", algs: ["f' r U r' U' r' F r S"] },
  { set: "OLL", name: "P Shape 1", algs: ["F U R U' R' F'"] },
  { set: "OLL", name: "P Shape 2", algs: ["R' U' F' U F R"] },
  { set: "OLL", name: "P Shape 3", algs: ["R' U' F U R U' R' F' R"] },
  { set: "OLL", name: "P Shape 4", algs: ["S R U R' U' R' F R f'"] },
  { set: "OLL", name: "C Shape 1", algs: ["R' U' R' F R F' U R"] },
  { set: "OLL", name: "C Shape 2", algs: ["f R f' U' r' U' R U M'"] },
  { set: "OLL", name: "Fish 1", algs: ["F R' F' R U R U' R'"] },
  { set: "OLL", name: "Fish 2", algs: ["R U2 R2' F R F' R U2 R'"] },
  { set: "OLL", name: "Fish 3", algs: ["R U R' U' R' F R2 U R' U' F'"] },
  { set: "OLL", name: "Fish 4", algs: ["R U R' U R' F R F' R U2 R'"] },
  { set: "OLL", name: "W Shape 1", algs: ["R U R' U R U' R' U' R' F R F'"] },
  { set: "OLL", name: "W Shape 2", algs: ["L' U' L U' L' U L U r U' r' F"] },
  { set: "OLL", name: "Hook 1", algs: ["F R U R' U' R U R' U' F'"] },
  { set: "OLL", name: "Hook 2", algs: ["F R' F' R U2 R U' R' U R U2 R'"] },
  { set: "OLL", name: "Hook 3", algs: ["r U R' U R U' R' U R U2 r'"] },
  { set: "OLL", name: "Hook 4", algs: ["r' U' R U' R' U R U' R' U2 r"] },
  { set: "OLL", name: "Hook 5", algs: ["r U' r2' U r2 U r2' U' r"] },
  { set: "OLL", name: "Hook 6", algs: ["r' U r2 U' r2' U' r2 U r'"] },
  { set: "OLL", name: "Line 1", algs: ["F U R U' R' U R U' R' F'"] },
  { set: "OLL", name: "Line 2", algs: ["R' F' U' F U' R U R' U R"] },
  { set: "OLL", name: "Line 3", algs: ["r U r' U R U' R' U R U' R' r U' r'"] },
  { set: "OLL", name: "Line 4", algs: ["R' F R U R U' R2 F' R2 U' R' U R U R'"] },
  { set: "OLL", name: "L Shape 1", algs: ["r U r' R U R' U' r U' r'"] },
  { set: "OLL", name: "L Shape 2", algs: ["R' F' R L' U' L U R' F R"] },
  { set: "OLL", name: "L Shape 3", algs: ["F U R U' R2 F' R U R U' R'"] },
  { set: "OLL", name: "L Shape 4", algs: ["R' F R U R' F' R F U' F'"] },
  { set: "OLL", name: "Awkward 1", algs: ["r2 D' r U r' D r2 U' r' U' r"] },
  { set: "OLL", name: "Awkward 2", algs: ["F U R U2 R' U' R U2 R' U' F'"] },
  { set: "OLL", name: "Awkward 3", algs: ["R U R' U R U2 R' F R U R' U' F'"] },
  { set: "OLL", name: "Awkward 4", algs: ["R' U' F2 u' R U R' D R2 B"] },
  { set: "OLL", name: "Dot 1", algs: ["R U2 R2 F R F' U2 R' F R F'"] },
  { set: "OLL", name: "Dot 2", algs: ["f U R U' R' S' U R U' R' F'"] },
  { set: "OLL", name: "Dot 3", algs: ["F R' F' R U S' R U' R' S"] },
  { set: "OLL", name: "Dot 4", algs: ["S' R U R' S U' R' F R F'"] },
  { set: "OLL", name: "Dot 5", algs: ["r U R' U R U2 r' r' U' R U' R' U2 r"] },
  { set: "OLL", name: "Dot 6", algs: ["R' F2 R2 U2 R' F' R U2 R2 F2 R"] },
  { set: "OLL", name: "Dot 7", algs: ["S R' U' R U R U R U' R' S'"] },
  { set: "OLL", name: "Dot 8", algs: ["R' F2 R2 U2 R' F R U2 R2 F2 R"] },
  // ---- PLL (21) ----
  { set: "PLL", name: "Ua-perm", algs: ["R U R' U R' U' R2 U' R' U R' U R"] },
  { set: "PLL", name: "Ub-perm", algs: ["R' U R' U' R' U' R' U R U R2"] },
  { set: "PLL", name: "H-perm", algs: ["M2 U' M2 U2 M2 U' M2"] },
  { set: "PLL", name: "Z-perm", algs: ["M' U' M2 U' M2 U' M' U2 M2"] },
  { set: "PLL", name: "Aa-perm", algs: ["x R' U R' D2 R U' R' D2 R2 x'"] },
  { set: "PLL", name: "Ab-perm", algs: ["x R2 D2 R U R' D2 R U' R x'"] },
  { set: "PLL", name: "E-perm", algs: ["x' R U' R' D R U R' D' R U R' D R U' R' D' x"] },
  { set: "PLL", name: "T-perm", algs: ["R U R' U' R' F R2 U' R' U' R U R' F'"] },
  { set: "PLL", name: "F-perm", algs: ["R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"] },
  { set: "PLL", name: "Ja-perm", algs: ["x R2 F R F' R U2 r' U r U2 x'"] },
  { set: "PLL", name: "Jb-perm", algs: ["R U R' F' R U R' U' R' F R2 U' R'"] },
  { set: "PLL", name: "Ra-perm", algs: ["R U' R' U' R U R D R' U' R D' R' U2 R'"] },
  { set: "PLL", name: "Rb-perm", algs: ["R' U2 R U2 R' F R U R' U' R' F' R2"] },
  { set: "PLL", name: "Y-perm", algs: ["F R U' R' U' R U R' F' R U R' U' R' F R F'"] },
  { set: "PLL", name: "Na-perm", algs: ["R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"] },
  { set: "PLL", name: "Nb-perm", algs: ["R' U R U' R' F' U' F R U R' U' R U' f R f'"] },
  { set: "PLL", name: "V-perm", algs: ["R' U R' U' R D' R' D R' U D' R2 U' R2 D R2"] },
  { set: "PLL", name: "Ga-perm", algs: ["R2 U R' U R' U' R U' R2 D U' R' U R D'"] },
  { set: "PLL", name: "Gb-perm", algs: ["D R' U' R U D' R2 U R' U R U' R U' R2"] },
  { set: "PLL", name: "Gc-perm", algs: ["D R2 U' R U' R U R' U R2 D' U R U' R'"] },
  { set: "PLL", name: "Gd-perm", algs: ["R U R' U' D R2 U' R U' R' U R' U R2 D'"] },
  // ---- F2L (38) ----
  { set: "F2L", name: "F2L 1 Easy inserts (R)", slot: "R", algs: ["U R U' R'", "R' F R F'"] },
  { set: "F2L", name: "F2L 1 Easy inserts (L)", slot: "L", algs: ["U' L' U L", "L F' L' F"] },
  { set: "F2L", name: "F2L 2 Easy inserts (R)", slot: "R", algs: ["R U R'"] },
  { set: "F2L", name: "F2L 2 Easy inserts (L)", slot: "L", algs: ["L' U' L"] },
  { set: "F2L", name: "F2L 3 Disconnected pairs (R)", slot: "R", algs: ["U' R U R' U2 R U' R'"] },
  { set: "F2L", name: "F2L 3 Disconnected pairs (L)", slot: "L", algs: ["U L' U' L U2' L' U L"] },
  { set: "F2L", name: "F2L 4 Disconnected pairs (R)", slot: "R", algs: ["U' R U2' R' U2 R U' R'"] },
  { set: "F2L", name: "F2L 4 Disconnected pairs (L)", slot: "L", algs: ["U L' U2 L U2' L' U L"] },
  { set: "F2L", name: "F2L 5 Disconnected pairs (R)", slot: "R", algs: ["U' R U R' U R U R'"] },
  { set: "F2L", name: "F2L 5 Disconnected pairs (L)", slot: "L", algs: ["U L' U' L U' L' U' L"] },
  { set: "F2L", name: "F2L 6 Disconnected pairs (R)", slot: "R", algs: ["U R U2' R' U R U' R'"] },
  { set: "F2L", name: "F2L 6 Disconnected pairs (L)", slot: "L", algs: ["U' L' U2 L U' L' U L"] },
  { set: "F2L", name: "F2L 7 Disconnected pairs (R)", slot: "R", algs: ["U2 R U R' U R U' R'"] },
  { set: "F2L", name: "F2L 7 Disconnected pairs (L)", slot: "L", algs: ["U2 L' U' L U' L' U L"] },
  { set: "F2L", name: "F2L 8 Corner in slot (R)", slot: "R", algs: ["U' R' F R F' R U R'"] },
  { set: "F2L", name: "F2L 8 Corner in slot (L)", slot: "L", algs: ["U L F' L' F L' U' L"] },
  { set: "F2L", name: "F2L 9 Corner in slot (R)", slot: "R", algs: ["R U' R' U R U' R'"] },
  { set: "F2L", name: "F2L 9 Corner in slot (L)", slot: "L", algs: ["L' U L U' L' U L"] },
  { set: "F2L", name: "F2L 10 Corner in slot (R)", slot: "R", algs: ["R U R' U' R U R'"] },
  { set: "F2L", name: "F2L 10 Corner in slot (L)", slot: "L", algs: ["L' U' L U L' U' L"] },
  { set: "F2L", name: "F2L 11 Edge in slot (R)", slot: "R", algs: ["U R U' R' U R U' R' U R U' R'"] },
  { set: "F2L", name: "F2L 12 Edge in slot (R)", slot: "R", algs: ["U' R' F R F' R U' R'"] },
  { set: "F2L", name: "F2L 13 Edge in slot (R)", slot: "R", algs: ["U' R U' R' U2 R U' R'"] },
  { set: "F2L", name: "F2L 14 Edge in slot (R)", slot: "R", algs: ["U R U R' U2' R U R'"] },
  { set: "F2L", name: "F2L 15 Edge in slot (R)", slot: "R", algs: ["U2 R U R' F R' F' R"] },
  { set: "F2L", name: "F2L 16 Edge in slot (R)", slot: "R", algs: ["U2 F' U' F U R U' R'"] },
  { set: "F2L", name: "F2L 17 Connected pairs (R)", slot: "R", algs: ["R U' R' U R U' R' U2 R U' R'"] },
  { set: "F2L", name: "F2L 17 Connected pairs (L)", slot: "L", algs: ["L' U L U' L' U L U2' L' U L"] },
  { set: "F2L", name: "F2L 18 Connected pairs (R)", slot: "R", algs: ["U' R U' R' U R U R'"] },
  { set: "F2L", name: "F2L 18 Connected pairs (L)", slot: "L", algs: ["U L' U L U' L' U' L"] },
  { set: "F2L", name: "F2L 19 Connected pairs (R)", slot: "R", algs: ["R U R' U2 R U' R' U R U' R'"] },
  { set: "F2L", name: "F2L 19 Connected pairs (L)", slot: "L", algs: ["L' U' L U2' L' U L U' L' U L"] },
  { set: "F2L", name: "F2L 20 Connected pairs (R)", slot: "R", algs: ["R U2' R' U' R U R'"] },
  { set: "F2L", name: "F2L 20 Connected pairs (L)", slot: "L", algs: ["L' U2 L U L' U' L"] },
  { set: "F2L", name: "F2L 21 Connected pairs (R)", slot: "R", algs: ["U R U' R' U' R U' R' U R U' R'"] },
  { set: "F2L", name: "F2L 21 Connected pairs (L)", slot: "L", algs: ["U' L' U L U L' U L U' L' U L"] },
  { set: "F2L", name: "F2L 22 Pieces in slot (R)", slot: "R", algs: ["R U' R' U' R U R' U2 R U' R'"] },
  { set: "F2L", name: "F2L 23 Pieces in slot (R)", slot: "R", algs: ["R U' R' U R U2' R' U R U' R'"] },
];

// =========================================================================
// 3. LOOKUP & VERIFICATION (Faithful port of lookup.py + Partial F2L)
// =========================================================================
const AUF = { 0: [], 1: [["U", 1]], 3: [["U", 3]], 2: [["U", 2]] };
const AUF_ORDER = [0, 1, 3, 2];

const LAST_LAYER = [];
const TOP_FACE = [];
STICKERS.forEach(({ pos, normal }, i) => {
  if (pos[1] === 1) LAST_LAYER.push(i);
  if (normal[0] === 0 && normal[1] === 1 && normal[2] === 0) TOP_FACE.push(i);
});

// ---- Handedness-aware valid piece orientations (for partial F2L) ----
const CORNER_CUBIES = CUBIES.filter(c => c.idxs.length === 3);
const EDGE_CUBIES = CUBIES.filter(c => c.idxs.length === 2);

const CORNER_HOME_INFO = CORNER_CUBIES.map(({ pos, idxs }) => {
  const homeLs = idxs.map(i => FACE_OF[STICKERS[i].normal.join(",")]); // ordered by x, y, z
  const key = homeLs.slice().sort().join("");
  const sHome = pos[0] * pos[1] * pos[2];
  return { key, pos, posKey: pos.join(","), sHome, homeLs };
});

const EDGE_HOME_INFO = EDGE_CUBIES.map(({ pos, idxs }) => {
  const homeLs = idxs.map(i => FACE_OF[STICKERS[i].normal.join(",")]);
  const key = homeLs.slice().sort().join("");
  return { key, pos, posKey: pos.join(","), homeLs };
});

function possibleCornersAt(L, posKey) {
  const cubie = CUBIES_MAP.get(posKey);
  const { pos, idxs } = cubie;
  const obs = idxs.map(i => L[i]);
  const sPos = pos[0] * pos[1] * pos[2];
  const out = [];
  for (const info of CORNER_HOME_INFO) {
    const [cx, cy, cz] = info.homeLs;
    const perms = (sPos === info.sHome)
      ? [[cx, cy, cz], [cy, cz, cx], [cz, cx, cy]]
      : [[cx, cz, cy], [cz, cy, cx], [cy, cx, cz]];
    const ok = perms.some(p =>
      (obs[0] === null || obs[0] === p[0]) &&
      (obs[1] === null || obs[1] === p[1]) &&
      (obs[2] === null || obs[2] === p[2])
    );
    if (ok) out.push(info.key);
  }
  return out;
}

function possibleEdgesAt(L, posKey) {
  const cubie = CUBIES_MAP.get(posKey);
  const obs = cubie.idxs.map(i => L[i]);
  const out = [];
  for (const info of EDGE_HOME_INFO) {
    const [c0, c1] = info.homeLs;
    const ok =
      ((obs[0] === null || obs[0] === c0) && (obs[1] === null || obs[1] === c1)) ||
      ((obs[0] === null || obs[0] === c1) && (obs[1] === null || obs[1] === c0));
    if (ok) out.push(info.key);
  }
  return out;
}

function fp_oll(L) {
  return LAST_LAYER.map(i => (L[i] === null ? null : L[i] === "U"));
}

function fp_pll(L) {
  return LAST_LAYER.map(i => L[i]);
}

function _find(L, wantSet) {
  for (const { pos, idxs } of CUBIES) {
    if (idxs.length === wantSet.size) {
      const ls = idxs.map(i => L[i]);
      const lsSet = new Set(ls);
      if (lsSet.size === wantSet.size && [...wantSet].every(w => lsSet.has(w))) {
        return [pos, ls];
      }
    }
  }
  return null;
}

function fp_f2l(L, slot = "R") {
  const c = _find(L, new Set(["D", "F", slot]));
  const e = _find(L, new Set(["F", slot]));
  return (c === null || e === null) ? null : [slot, c, e];
}

function _fp(c, L) {
  if (c.set === "F2L") return fp_f2l(L, c.slot || "R");
  return c.set === "OLL" ? fp_oll(L) : fp_pll(L);
}

function _combos(kind) {
  if (kind !== "PLL") return AUF_ORDER.map(a => [a, 0]);
  const combos = [];
  for (const a of AUF_ORDER) {
    for (const b of AUF_ORDER) combos.push([a, b]);
  }
  return combos.sort((x, y) => ((x[0] !== 0) + (x[1] !== 0)) - ((y[0] !== 0) + (y[1] !== 0)));
}

const LOOKUP_INDEX = { OLL: new Map(), PLL: new Map(), F2L: new Map() };
const CASE_FPS = new Map();
const COLLISIONS = [];

function build_index() {
  for (const c of CASES) {
    const kind = c.set;
    const alg = parse(c.algs[0]);
    const keyName = `${kind}|${c.name}`;
    CASE_FPS.set(keyName, new Set());
    for (const [pre, post] of _combos(kind)) {
      const seq = [...AUF[pre], ...alg, ...AUF[post]];
      const fp = _fp(c, new Cube().apply(invert(seq)).letters());
      const fpKey = JSON.stringify(fp);
      CASE_FPS.get(keyName).add(fpKey);
      const prev = LOOKUP_INDEX[kind].get(fpKey);
      if (!prev) {
        const entry = { fp, c, pre, post };
        if (kind === "F2L" && fp !== null) {
          entry.slot = fp[0];
          entry.cPosKey = fp[1][0].join(",");
          entry.cLs = fp[1][1];
          entry.ePosKey = fp[2][0].join(",");
          entry.eLs = fp[2][1];
        }
        LOOKUP_INDEX[kind].set(fpKey, entry);
      } else if (prev.c !== c) {
        COLLISIONS.push(`${kind}: '${prev.c.name}' and '${c.name}' are the same case`);
      }
    }
  }
}
build_index();

function stage(L) {
  const belowOk = STICKERS.every(({ pos, normal }, i) => {
    if (pos[1] < 1) {
      return L[i] === null || L[i] === FACE_OF[normal.join(",")];
    }
    return true;
  });
  if (!belowOk) return "F2L";
  if (TOP_FACE.every(i => L[i] === "U")) return "PLL";

  // Partial-F2L clues when belowOk is true (none can ever trigger on a valid OLL/PLL cube)
  // Clue A: Any last-layer sticker has the D color
  if (LAST_LAYER.some(i => L[i] === "D")) return "F2L";

  // Clue B: Any U-layer edge has both stickers painted and neither is U
  for (const { pos, idxs } of EDGE_CUBIES) {
    if (pos[1] === 1) {
      const a = L[idxs[0]], b = L[idxs[1]];
      if (a !== null && b !== null && a !== "U" && b !== "U") return "F2L";
    }
  }

  // Clue C: Any U-layer corner has >= 1 painted sticker and no valid U-layer corner identity
  for (const { pos, idxs } of CORNER_CUBIES) {
    if (pos[1] === 1) {
      if (idxs.some(i => L[i] !== null)) {
        const poss = possibleCornersAt(L, pos.join(","));
        if (!poss.some(k => k.includes("U"))) return "F2L";
      }
    }
  }

  return "OLL";
}

function _match(user, ref) {
  for (let i = 0; i < user.length; i++) {
    if (user[i] !== null && user[i] !== ref[i]) return false;
  }
  return true;
}

function _result(kind, c, pre, post, rotate = "", meta = null) {
  const res = {
    set: kind,
    name: c.name,
    rotate,
    algs: c.algs.map(a => fmt([...AUF[pre], ...parse(a), ...AUF[post]])),
  };
  if (meta) Object.assign(res, meta);
  return res;
}

function identify(cube, forcedStage = null) {
  const L = cube.letters();
  const kind = forcedStage || stage(L);
  const results = [];
  if (kind === "F2L") {
    // Fast exact path when no stickers are blank
    if (!L.includes(null)) {
      for (let k = 0; k < 4; k++) {
        const rot = cube.copy().apply(k ? [["y", k]] : []);
        const rotL = rot.letters();
        for (const slot of ["R", "L"]) {
          const hit = LOOKUP_INDEX.F2L.get(JSON.stringify(fp_f2l(rotL, slot)));
          if (hit) {
            results.push(_result(kind, hit.c, hit.pre, hit.post, k ? fmt([["y", k]]) : ""));
          }
        }
      }
      return [kind, results];
    }

    // Partial F2L path when L contains null (blank) stickers
    const tier1 = [];
    const tier2 = [];
    const f2lEntries = Array.from(LOOKUP_INDEX.F2L.values());

    for (let k = 0; k < 4; k++) {
      const rot = cube.copy().apply(k ? [["y", k]] : []);
      const rotL = rot.letters();
      const rotateStr = k ? fmt([["y", k]]) : "";

      const cornerPoss = {};
      for (const { pos } of CORNER_CUBIES) {
        const pk = pos.join(",");
        cornerPoss[pk] = possibleCornersAt(rotL, pk);
      }
      const edgePoss = {};
      for (const { pos } of EDGE_CUBIES) {
        const pk = pos.join(",");
        edgePoss[pk] = possibleEdgesAt(rotL, pk);
      }

      for (const slot of ["R", "L"]) {
        const cKey = ["D", "F", slot].sort().join("");
        const eKey = ["F", slot].sort().join("");

        const forcedCorners = Object.keys(cornerPoss).filter(pk => cornerPoss[pk].length === 1 && cornerPoss[pk][0] === cKey);
        if (forcedCorners.length > 1) continue;
        const forcedCornerPos = forcedCorners.length === 1 ? forcedCorners[0] : null;

        const forcedEdges = Object.keys(edgePoss).filter(pk => edgePoss[pk].length === 1 && edgePoss[pk][0] === eKey);
        if (forcedEdges.length > 1) continue;
        const forcedEdgePos = forcedEdges.length === 1 ? forcedEdges[0] : null;

        const validCornerPositions = Object.keys(cornerPoss).filter(pk => cornerPoss[pk].includes(cKey));
        const validEdgePositions = Object.keys(edgePoss).filter(pk => edgePoss[pk].includes(eKey));

        for (const entry of f2lEntries) {
          if (entry.slot !== slot) continue;
          if (forcedCornerPos !== null && forcedCornerPos !== entry.cPosKey) continue;
          if (forcedEdgePos !== null && forcedEdgePos !== entry.ePosKey) continue;

          // Direct sticker check on corner
          const cIdxs = CUBIES_MAP.get(entry.cPosKey).idxs;
          let cPainted = 0;
          let cMatch = true;
          for (let j = 0; j < 3; j++) {
            const v = rotL[cIdxs[j]];
            if (v !== null) {
              if (v !== entry.cLs[j]) { cMatch = false; break; }
              cPainted++;
            }
          }
          if (!cMatch) continue;

          // Direct sticker check on edge
          const eIdxs = CUBIES_MAP.get(entry.ePosKey).idxs;
          let ePainted = 0;
          let eMatch = true;
          for (let j = 0; j < 2; j++) {
            const v = rotL[eIdxs[j]];
            if (v !== null) {
              if (v !== entry.eLs[j]) { eMatch = false; break; }
              ePainted++;
            }
          }
          if (!eMatch) continue;

          const cCertain = (forcedCornerPos === entry.cPosKey);
          const eCertain = (forcedEdgePos === entry.ePosKey);
          const cOnly = (validCornerPositions.length === 1 && validCornerPositions[0] === entry.cPosKey);
          const eOnly = (validEdgePositions.length === 1 && validEdgePositions[0] === entry.ePosKey);
          const cOk = (cPainted >= 1 || cOnly);
          const eOk = (ePainted >= 1 || eOnly);

          if (cOk && eOk) {
            tier1.push(_result(kind, entry.c, entry.pre, entry.post, rotateStr, {
              paintedCount: cPainted + ePainted,
              cPainted, ePainted, cCertain, eCertain,
              tier: 1, pre: entry.pre
            }));
          } else if ((cCertain && ePainted === 0) || (eCertain && cPainted === 0)) {
            tier2.push(_result(kind, entry.c, entry.pre, entry.post, rotateStr, {
              paintedCount: cPainted + ePainted,
              cPainted, ePainted, cCertain, eCertain,
              tier: 2, pre: entry.pre,
              note: cCertain ? "corner only" : "edge only"
            }));
          }
        }
      }
    }

    const chosen = tier1.length > 0 ? tier1 : tier2;
    chosen.sort((a, b) => {
      const certA = (a.cCertain && a.eCertain) ? 1 : 0;
      const certB = (b.cCertain && b.eCertain) ? 1 : 0;
      if (certB !== certA) return certB - certA;
      if (b.paintedCount !== a.paintedCount) return b.paintedCount - a.paintedCount;
      const rotA = a.rotate === "" ? 1 : 0;
      const rotB = b.rotate === "" ? 1 : 0;
      if (rotB !== rotA) return rotB - rotA;
      const preA = a.pre === 0 ? 1 : 0;
      const preB = b.pre === 0 ? 1 : 0;
      if (preB !== preA) return preB - preA;
      return a.name.localeCompare(b.name);
    });

    const seen = new Set();
    for (const item of chosen) {
      const dedupKey = `${item.name}|${item.rotate}|${item.algs[0]}`;
      if (!seen.has(dedupKey)) {
        seen.add(dedupKey);
        results.push(item);
      }
    }
  } else {
    const user = kind === "OLL" ? fp_oll(L) : fp_pll(L);
    for (const { fp, c, pre, post } of LOOKUP_INDEX[kind].values()) {
      if (_match(user, fp)) {
        results.push(_result(kind, c, pre, post));
      }
    }
  }
  return [kind, results];
}

function report(cube, forcedStage = null) {
  const problems = cube.validate();
  if (problems.length > 0) {
    return "Can't be a real cube:\n  - " + problems.join("\n  - ");
  }
  const [kind, matches] = identify(cube, forcedStage);
  if (matches.length === 0) {
    return `Stage looks like ${kind}, but no case in the database matches.`;
  }
  const lines = [`Stage: ${kind}`];
  for (const m of matches) {
    lines.push(`  ${m.name}` + (m.rotate ? `  (first rotate the cube: ${m.rotate})` : ""));
    for (const a of m.algs) lines.push(`    ${a}`);
  }
  return lines.join("\n");
}

function _forward_ok(kind, L, slot = "R") {
  const x = slot === "R" ? 1 : -1;
  for (let i = 0; i < 54; i++) {
    const { pos, normal } = STICKERS[i];
    if (pos[1] < 1 && L[i] !== FACE_OF[normal.join(",")]) {
      if (kind === "F2L" && pos[0] === x && (pos[1] === -1 || pos[1] === 0) && pos[2] === 1) {
        continue;
      }
      return false;
    }
  }
  return kind !== "PLL" || TOP_FACE.every(i => L[i] === "U");
}

function verify() {
  const problems = COLLISIONS.slice();
  for (const c of CASES) {
    const kind = c.set;
    const name = c.name;
    const slot = c.slot || "R";
    for (const a of c.algs) {
      const toks = parse(a);
      if (!_forward_ok(kind, new Cube().apply(toks).letters(), slot)) {
        problems.push(`${kind} ${name}: '${a}' disturbs pieces it shouldn't (typo?)`);
      }
      const fp = _fp(c, new Cube().apply(invert(toks)).letters());
      if (kind === "F2L" && JSON.stringify(fp) === JSON.stringify(_fp(c, new Cube().letters()))) {
        problems.push(`${kind} ${name}: '${a}' doesn't move its slot's pair (wrong slot?)`);
      }
      if (!CASE_FPS.get(`${kind}|${name}`).has(JSON.stringify(fp))) {
        problems.push(`${kind} ${name}: alternate '${a}' is not the same case as the first alg`);
      }
    }
  }
  return problems;
}

// =========================================================================
// 4. COLOR SCHEMES & VISUAL PALETTES
// =========================================================================
const SCHEMES = {
  cfop: {
    name: "Yellow Top (CFOP)",
    map: { U: "Y", R: "O", F: "G", D: "W", L: "R", B: "B" },
  },
  wca: {
    name: "White Top (WRGYOB)",
    map: { U: "W", R: "R", F: "G", D: "Y", L: "O", B: "B" },
  },
  letters: {
    name: "Face Letters (URFDLB)",
    map: { U: "U", R: "R", F: "F", D: "D", L: "L", B: "B" },
  }
};

const COLOR_LETTER_STYLES = {
  Y: { bg: "#FFD500", text: "#0f172a", label: "Yellow" },
  W: { bg: "#FFFFFF", text: "#0f172a", label: "White" },
  G: { bg: "#009B48", text: "#ffffff", label: "Green" },
  B: { bg: "#0045AD", text: "#ffffff", label: "Blue" },
  O: { bg: "#FF5800", text: "#ffffff", label: "Orange" },
  R: { bg: "#B71234", text: "#ffffff", label: "Red" },
};

const FACE_LETTER_STYLES = {
  U: { bg: "#FFD500", text: "#0f172a", label: "U (Yellow)" },
  D: { bg: "#FFFFFF", text: "#0f172a", label: "D (White)" },
  F: { bg: "#009B48", text: "#ffffff", label: "F (Green)" },
  B: { bg: "#0045AD", text: "#ffffff", label: "B (Blue)" },
  R: { bg: "#FF5800", text: "#ffffff", label: "R (Orange)" },
  L: { bg: "#B71234", text: "#ffffff", label: "L (Red)" },
};

function getStickerStyle(ch) {
  if (ch === null) return null;
  const palette = activeSchemeKey === "letters" ? FACE_LETTER_STYLES : COLOR_LETTER_STYLES;
  return palette[ch] || COLOR_LETTER_STYLES[ch] || FACE_LETTER_STYLES[ch] || { bg: "#a855f7", text: "#ffffff", label: ch };
}

// =========================================================================
// 5. APPLICATION STATE
// =========================================================================
let activeSchemeKey = "cfop";
let currentCube = makeSolvedCube(activeSchemeKey);
let activeTool = "paint"; // "paint" | "twist-cw" | "twist-ccw"
let activeBrush = SCHEMES[activeSchemeKey].map.U; // string or null (eraser)
let isPainting = false;
let showLetters = true;
let historyStack = [];
let animTimer = null;
let stageOverride = null; // null = Auto, or "F2L" | "OLL" | "PLL"
let showAllMatches = false;

// 3D rotation angles
let rotX = -26;
let rotY = -36;

function makeSolvedCube(schemeKey) {
  const m = SCHEMES[schemeKey].map;
  return new Cube(new Cube().s.map(c => m[c]));
}

function pushHistory() {
  historyStack.push(currentCube.copy());
  if (historyStack.length > 60) historyStack.shift();
  syncUndoButtons();
}

// Keyboard color keys -> the brush for that color in the active scheme
const COLOR_KEYS = { y: "yellow", o: "orange", g: "green", w: "white", r: "red", b: "blue" };
function brushForColorKey(key) {
  const map = SCHEMES[activeSchemeKey].map;
  for (const f of FACES) {
    const ch = map[f];
    const st = getStickerStyle(ch);
    if (st && st.label.toLowerCase().includes(COLOR_KEYS[key])) return ch;
  }
  return null;
}
// Palette order: white, red, blue, orange, green, yellow (also the 1-6 number keys)
const PALETTE_ORDER = ["white", "red", "blue", "orange", "green", "yellow"];
function paletteFaces() {
  const map = SCHEMES[activeSchemeKey].map;
  const rank = f => PALETTE_ORDER.findIndex(c => getStickerStyle(map[f]).label.toLowerCase().includes(c));
  return [...FACES].sort((a, b) => rank(a) - rank(b));
}
function keyForBrush(ch) {
  for (const k of Object.keys(COLOR_KEYS)) if (brushForColorKey(k) === ch) return k.toUpperCase();
  return null;
}

function syncUndoButtons() {
  document.querySelectorAll(".undo-btn").forEach(b => { b.disabled = historyStack.length === 0; });
}

function stopAnimation() {
  if (animTimer !== null) {
    clearInterval(animTimer);
    animTimer = null;
  }
  document.getElementById("anim-bar").classList.add("hidden");
}

function animateSequence(algStr) {
  stopAnimation();
  let tokens;
  try {
    tokens = parse(algStr);
  } catch (e) {
    showAlgError(e.message);
    return;
  }
  if (tokens.length === 0) return;
  hideAlgError();
  pushHistory();

  const animBar = document.getElementById("anim-bar");
  const animTokensEl = document.getElementById("anim-tokens");
  animBar.classList.remove("hidden");

  let step = 0;
  const renderTokens = () => {
    animTokensEl.innerHTML = tokens.map((t, idx) => {
      const text = fmt([t]);
      const cls = idx < step
        ? "text-slate-500 px-1.5 py-0.5 rounded"
        : idx === step
          ? "bg-emerald-500 text-slate-950 font-bold px-1.5 py-0.5 rounded"
          : "text-slate-300 px-1.5 py-0.5 rounded";
      return `<span class="${cls}">${text}</span>`;
    }).join("");
  };

  renderTokens();
  animTimer = setInterval(() => {
    if (step >= tokens.length) {
      stopAnimation();
      return;
    }
    currentCube.apply([tokens[step]]);
    step++;
    renderTokens();
    renderAll();
  }, 280);
}

function showAlgError(msg) {
  const el = document.getElementById("alg-error");
  el.textContent = "Error: " + msg;
  el.classList.remove("hidden");
}

function hideAlgError() {
  document.getElementById("alg-error").classList.add("hidden");
}

function setHoveredCubie(stickerIdx) {
  document.querySelectorAll(".cubie-hover-highlight").forEach(el => {
    el.classList.remove("cubie-hover-highlight");
  });
  if (stickerIdx === null || activeTool === "paint") return;
  const cubie = STICKER_TO_CUBIE[stickerIdx];
  if (!cubie || cubie.idxs.length < 2) return;
  for (const idx of cubie.idxs) {
    document.querySelectorAll(`[data-sticker-idx="${idx}"]`).forEach(el => {
      el.classList.add("cubie-hover-highlight");
    });
  }
}

function applyPieceTool(stickerIdx, reverse = false) {
  const cubie = STICKER_TO_CUBIE[stickerIdx];
  if (!cubie || cubie.idxs.length < 2) return;
  stopAnimation();
  pushHistory();
  const posKey = cubie.pos.join(",");
  if (cubie.idxs.length === 3) {
    const baseDir = activeTool === "twist-ccw" ? -1 : 1;
    currentCube.twistCorner(posKey, reverse ? -baseDir : baseDir);
  } else if (cubie.idxs.length === 2) {
    currentCube.flipEdge(posKey);
  }
  renderAll();
  setHoveredCubie(stickerIdx);
}

// =========================================================================
// 6. RENDERING: 3D CUBE, 2D NET, PALETTE, STATUS, MATCHES
// =========================================================================
function update3DTransform(smooth = false) {
  const el = document.getElementById("cube-3d");
  if (smooth) el.classList.add("smooth-reset");
  else el.classList.remove("smooth-reset");
  el.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
}

function render3DCube() {
  for (const face of FACES) {
    const faceEl = document.querySelector(`[data-face3d="${face}"]`);
    const grid = FACE_GRIDS[face];
    let html = "";
    for (let k = 0; k < 9; k++) {
      const idx = grid[k];
      const ch = currentCube.s[idx];
      const st = getStickerStyle(ch);
      const cursorCls = activeTool === "paint"
        ? "cursor-pointer paintable"
        : (k !== 4 ? "cursor-pointer" : "");
      if (st) {
        html += `<div class="cube-sticker-3d ${cursorCls}" data-sticker-idx="${idx}" style="background:${st.bg};color:${st.text};">${showLetters ? ch : ""}</div>`;
      } else {
        html += `<div class="cube-sticker-3d net-sticker-unknown ${cursorCls} text-slate-500" data-sticker-idx="${idx}">${showLetters ? "." : ""}</div>`;
      }
    }
    faceEl.innerHTML = html;
  }
  update3DTransform(false);
}

function render2DNet() {
  for (const face of FACES) {
    const container = document.getElementById(`net-face-${face}`);
    const grid = FACE_GRIDS[face];
    let html = `<div class="text-[10px] font-mono text-slate-400 text-center mb-1 font-semibold">${face}</div>`;
    html += `<div class="grid grid-cols-3 gap-1">`;
    for (let k = 0; k < 9; k++) {
      const idx = grid[k];
      const ch = currentCube.s[idx];
      const st = getStickerStyle(ch);
      const isCenter = k === 4;
      const centerRing = isCenter ? "ring-1 ring-white/50" : "";
      if (st) {
        html += `<div class="net-sticker ${centerRing} flex items-center justify-center text-[11px] font-mono font-bold"
          data-sticker-idx="${idx}" style="background:${st.bg};color:${st.text};" title="${face}[${Math.floor(k/3)},${k%3}] = ${ch}">
          ${showLetters ? ch : ""}
        </div>`;
      } else {
        html += `<div class="net-sticker net-sticker-unknown ${centerRing} flex items-center justify-center text-[11px] font-mono text-slate-500"
          data-sticker-idx="${idx}" title="${face}[${Math.floor(k/3)},${k%3}] = unknown (.)">
          ${showLetters ? "." : ""}
        </div>`;
      }
    }
    html += `</div>`;
    container.innerHTML = html;
  }
}

function renderPalette() {
  const container = document.getElementById("palette-buttons");
  const pieceContainer = document.getElementById("piece-tool-buttons");
  const toolHint = document.getElementById("tool-hint");
  const scheme = SCHEMES[activeSchemeKey].map;
  let html = "";
  for (const f of paletteFaces()) {
    const ch = scheme[f];
    const st = getStickerStyle(ch);
    const active = activeTool === "paint" && activeBrush === ch;
    html += `<button data-brush="${ch}" class="w-8 h-8 rounded-lg font-mono text-xs font-bold transition flex items-center justify-center ${active ? "ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950 scale-105" : "opacity-75 hover:opacity-100"}"
      style="background:${st.bg};color:${st.text};" title="Paint ${ch} (${f} center)${keyForBrush(ch) ? " — keys: " + keyForBrush(ch) + " or " + (paletteFaces().indexOf(f) + 1) : ""}">${ch}</button>`;
  }
  const isEraser = activeTool === "paint" && activeBrush === null;
  html += `<button data-brush="__NULL__" class="px-2.5 h-8 rounded-lg font-mono text-xs font-semibold net-sticker-unknown text-slate-300 transition flex items-center justify-center ${isEraser ? "ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950" : "opacity-75 hover:opacity-100"}"
    title="Erase sticker (set to unknown '.') — keys: Backspace, Delete, .">. (Erase)</button>`;
  container.innerHTML = html;

  const isCw = activeTool === "twist-cw";
  const isCcw = activeTool === "twist-ccw";
  pieceContainer.innerHTML = `
    <button data-piece-tool="twist-cw" class="px-2.5 h-8 rounded-lg text-xs font-semibold transition flex items-center gap-1 border ${isCw ? "bg-sky-600 text-white border-sky-400 ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950" : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"}"
      title="Click any corner to twist clockwise, or any edge to flip (Shift+click or right-click twists CCW) — key: E">
      <span>↻</span><span>Twist CW / Flip</span>
    </button>
    <button data-piece-tool="twist-ccw" class="px-2.5 h-8 rounded-lg text-xs font-semibold transition flex items-center gap-1 border ${isCcw ? "bg-sky-600 text-white border-sky-400 ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950" : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"}"
      title="Click any corner to twist counter-clockwise, or any edge to flip — key: Q">
      <span>↺</span><span>Twist CCW / Flip</span>
    </button>
  `;

  const sceneHint = document.getElementById("cube-scene-hint");
  if (activeTool === "paint") {
    toolHint.classList.add("hidden");
    setHoveredCubie(null);
    if (sceneHint) sceneHint.textContent = "Drag: rotate · Shift+drag: turn layer · Click: paint";
  } else {
    const dirLabel = activeTool === "twist-cw" ? "clockwise" : "counter-clockwise";
    toolHint.textContent = `Click any corner on the 2D net or 3D cube to twist ${dirLabel}, or any edge to flip. (Shift+click or right-click reverses corner twist.)`;
    toolHint.classList.remove("hidden");
    if (sceneHint) sceneHint.textContent = "Drag: rotate · Shift+drag: turn layer · Click: twist/flip";
  }

  container.querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.brush;
      activeTool = "paint";
      activeBrush = val === "__NULL__" ? null : val;
      renderPalette();
      render3DCube();
    });
  });

  pieceContainer.querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", () => {
      activeTool = btn.dataset.pieceTool;
      renderPalette();
      render3DCube();
    });
  });
}

function renderStatusAndLookup() {
  const statusDot = document.getElementById("status-dot");
  const statusTitle = document.getElementById("status-title");
  const statusSubtitle = document.getElementById("status-subtitle");
  const stageBadge = document.getElementById("stage-badge");
  const valErrorsEl = document.getElementById("validation-errors");
  const matchesList = document.getElementById("matches-list");
  const matchCount = document.getElementById("match-count");
  const liveReport = document.getElementById("live-report-output");

  const problems = currentCube.validate();
  const isPartial = currentCube.s.includes(null);

  // Live CLI report
  liveReport.textContent = currentCube.toAsciiString() + "\n\n" + report(currentCube, stageOverride);

  if (problems.length > 0) {
    statusDot.className = "w-2.5 h-2.5 rounded-full bg-rose-500";
    statusTitle.textContent = "Impossible Cube";
    statusSubtitle.textContent = "Fix the validation issues below to look up cases.";
    stageBadge.textContent = "Invalid";
    stageBadge.className = "text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30";

    valErrorsEl.classList.remove("hidden");
    valErrorsEl.innerHTML = problems.map(p =>
      `<div class="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-3 py-2 font-mono">• ${p}</div>`
    ).join("");

    matchCount.textContent = "—";
    matchesList.innerHTML = `<div class="text-xs text-slate-500 text-center py-6">Lookup disabled while cube state is invalid.</div>`;
    return;
  }

  valErrorsEl.classList.add("hidden");
  valErrorsEl.innerHTML = "";

  const [kind, matches] = identify(currentCube, stageOverride);
  const solved = !isPartial && currentCube.is_solved();

  if (solved) {
    statusDot.className = "w-2.5 h-2.5 rounded-full bg-emerald-400";
    statusTitle.textContent = "Solved Cube";
    statusSubtitle.textContent = "All 54 stickers match their centers. Apply a scramble or load a case to explore.";
  } else if (isPartial) {
    const paintedCount = currentCube.s.filter(x => x !== null).length;
    statusDot.className = "w-2.5 h-2.5 rounded-full bg-amber-400";
    statusTitle.textContent = `Valid (Partial · ${paintedCount}/54 painted)`;
    statusSubtitle.textContent = "Unpainted stickers act as wildcards during F2L, OLL, and PLL lookup.";
  } else {
    statusDot.className = "w-2.5 h-2.5 rounded-full bg-sky-400";
    statusTitle.textContent = "Valid Cube (Full 54/54)";
    statusSubtitle.textContent = "Passed piece, twist, flip, and permutation parity checks.";
  }

  const stageColors = {
    F2L: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    OLL: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    PLL: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  };
  stageBadge.textContent = `Stage: ${kind}${stageOverride ? " (forced)" : ""}`;
  stageBadge.className = `text-xs font-mono font-semibold px-2.5 py-1 rounded-lg border ${stageColors[kind]}`;

  matchCount.textContent = `${matches.length} ${matches.length === 1 ? "match" : "matches"}`;

  if (matches.length === 0) {
    matchesList.innerHTML = `<div class="text-xs text-slate-400 bg-slate-950 border border-slate-800 rounded-xl p-4 text-center">
      ${solved ? "Cube is already solved — no algorithm needed!" : `Stage looks like <span class="font-mono text-slate-200">${kind}</span>, but no case in the database matches.`}
    </div>`;
    return;
  }

  let bannerHtml = "";
  if (isPartial && kind === "F2L" && matches[0].tier === 2) {
    bannerHtml += `<div class="text-[11px] text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 rounded-lg px-3 py-1.5 mb-2">
      Only one piece of the pair is painted (${matches[0].note}) — paint at least 1 sticker of the matching piece to narrow down.
    </div>`;
  } else if (isPartial && matches.length > 1) {
    bannerHtml += `<div class="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-1.5 mb-2">
      Showing ${matches.length} possible ${kind} matches — paint more stickers to narrow down.
    </div>`;
  }

  const limit = showAllMatches ? matches.length : 12;
  const visibleMatches = matches.slice(0, limit);

  const cardsHtml = visibleMatches.map(m => {
    const algsHtml = m.algs.map(a => {
      const fullSeq = m.rotate ? `${m.rotate} ${a}` : a;
      return `
        <div class="mt-2 bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
          <code class="text-xs font-mono text-sky-300 break-all">${a}</code>
          <div class="flex items-center gap-1.5 shrink-0">
            <button class="match-anim-btn px-2 py-1 rounded-md text-[11px] font-medium bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/30 transition" data-seq="${fullSeq}">
              Animate
            </button>
            <button class="match-apply-btn px-2 py-1 rounded-md text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition" data-seq="${fullSeq}">
              Apply
            </button>
          </div>
        </div>`;
    }).join("");

    let partialBadge = "";
    if (m.set === "F2L" && typeof m.paintedCount === "number" && m.paintedCount < 5) {
      const badgeText = m.note ? m.note : `${m.paintedCount}/5 stickers`;
      partialBadge = `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">${badgeText}</span>`;
    }

    return `
      <div class="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${stageColors[m.set]}">${m.set}</span>
            <span class="text-sm font-semibold text-white">${m.name}</span>
            ${partialBadge}
          </div>
          ${m.rotate ? `<span class="text-[11px] font-mono px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/30">First rotate: ${m.rotate}</span>` : ""}
        </div>
        ${algsHtml}
      </div>`;
  }).join("");

  let expandHtml = "";
  if (matches.length > 12) {
    expandHtml = `<button id="btn-toggle-all-matches" class="w-full py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition">
      ${showAllMatches ? "Show top 12 matches" : `Show all ${matches.length} matches`}
    </button>`;
  }

  matchesList.innerHTML = bannerHtml + cardsHtml + expandHtml;

  const toggleBtn = document.getElementById("btn-toggle-all-matches");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      showAllMatches = !showAllMatches;
      renderStatusAndLookup();
    });
  }

  matchesList.querySelectorAll(".match-apply-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      stopAnimation();
      pushHistory();
      currentCube.apply(btn.dataset.seq);
      renderAll();
    });
  });
  matchesList.querySelectorAll(".match-anim-btn").forEach(btn => {
    btn.addEventListener("click", () => animateSequence(btn.dataset.seq));
  });
}

function renderAll() {
  render3DCube();
  render2DNet();
  renderStatusAndLookup();
}

// =========================================================================
// 7. MOVE PADS
// =========================================================================
function buildMovePads() {
  const basicMoves = [
    "U", "U'", "U2", "R", "R'", "R2", "F", "F'", "F2",
    "D", "D'", "D2", "L", "L'", "L2", "B", "B'", "B2"
  ];
  const extraMoves = [
    "r", "r'", "l", "l'", "f", "f'", "u", "u'", "d",
    "M", "M'", "M2", "S", "S'", "E", "E'", "x", "x'",
    "y", "y'", "y2", "z", "z'"
  ];

  const makeButtons = (list, elId) => {
    const el = document.getElementById(elId);
    el.innerHTML = list.map(m =>
      `<button data-move="${m}" class="move-btn py-1.5 rounded-lg text-xs font-mono font-semibold bg-slate-800 hover:bg-sky-600 hover:text-white text-slate-200 border border-slate-700/80 transition active:scale-95">${m}</button>`
    ).join("");
    el.querySelectorAll(".move-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        stopAnimation();
        pushHistory();
        currentCube.apply(btn.dataset.move);
        renderAll();
      });
    });
  };

  makeButtons(basicMoves, "moves-basic");
  makeButtons(extraMoves, "moves-extra");
}

// =========================================================================
// 8. ALGORITHM BROWSER (116 CASES WITH COMPUTED SVG PREVIEWS)
// =========================================================================
function makeF2l3dSvg(cube, slot) {
  // 3D perspective projection from the UFR corner (R slot) or UFL corner (L slot)
  const yaw = (slot === "L" ? -42 : 42) * Math.PI / 180;
  const pitch = 29 * Math.PI / 180;
  const D = 10.5;
  const focal = 186;

  const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
  const sinP = Math.sin(pitch), cosP = Math.cos(pitch);

  const cam = [D * sinY * cosP, D * sinP, D * cosY * cosP];
  const fwd = [-sinY * cosP, -sinP, -cosY * cosP];
  const camRight = [cosY, 0, -sinY];
  const camUp = [-sinY * sinP, cosP, -cosY * sinP];

  const project = (pt) => {
    const vx = pt[0] - cam[0];
    const vy = pt[1] - cam[1];
    const vz = pt[2] - cam[2];
    const px = vx * camRight[0] + vy * camRight[1] + vz * camRight[2];
    const py = vx * camUp[0] + vy * camUp[1] + vz * camUp[2];
    const pz = vx * fwd[0] + vy * fwd[1] + vz * fwd[2];
    const s = focal / pz;
    return [50 + px * s, 46.5 - py * s];
  };

  const ptsStr = (pts) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

  const faces = slot === "L"
    ? [
        { name: "U", shade: 0.0 },
        { name: "L", shade: 0.09 },
        { name: "F", shade: 0.19 },
      ]
    : [
        { name: "U", shade: 0.0 },
        { name: "F", shade: 0.09 },
        { name: "R", shade: 0.19 },
      ];

  let svgParts = `<ellipse cx="50" cy="92.5" rx="28" ry="4.5" fill="rgba(0,0,0,0.55)" />`;

  for (const { name, shade } of faces) {
    const n = NORMALS[name];
    const [up, right] = _VIEW[name];
    const grid = FACE_GRIDS[name];

    const facePt = (u, v) => project([
      1.5 * n[0] + u * up[0] + v * right[0],
      1.5 * n[1] + u * up[1] + v * right[1],
      1.5 * n[2] + u * up[2] + v * right[2],
    ]);

    // Dark plastic face base with subtle bevel
    const basePoly = ptsStr([
      facePt(1.5, -1.5), facePt(1.5, 1.5), facePt(-1.5, 1.5), facePt(-1.5, -1.5),
    ]);
    svgParts += `<polygon points="${basePoly}" fill="#090d16" stroke="#090d16" stroke-width="2.4" stroke-linejoin="round" />`;

    // 9 individual rounded sticker tiles
    const h = 0.415;
    for (let r = 0; r < 3; r++) {
      const ru = 1 - r;
      for (let col = 0; col < 3; col++) {
        const cu = col - 1;
        const idx = grid[r * 3 + col];
        const st = getStickerStyle(cube.s[idx]);
        const fill = st ? st.bg : "#1e293b";
        const poly = ptsStr([
          facePt(ru + h, cu - h),
          facePt(ru + h, cu + h),
          facePt(ru - h, cu + h),
          facePt(ru - h, cu - h),
        ]);
        svgParts += `<polygon points="${poly}" fill="${fill}" stroke="${fill}" stroke-width="1.2" stroke-linejoin="round" />`;
      }
    }

    // Directional studio lighting overlay per face
    if (shade > 0) {
      svgParts += `<polygon points="${basePoly}" fill="rgba(0,0,0,${shade})" pointer-events="none" />`;
    } else {
      svgParts += `<polygon points="${basePoly}" fill="rgba(255,255,255,0.04)" pointer-events="none" />`;
    }
  }

  // Subtle specular edge highlight along the front corner ridges
  const sx = slot === "L" ? -1.5 : 1.5;
  const corner = project([sx, 1.5, 1.5]);
  const ridgeVert = project([sx, -1.5, 1.5]);
  const ridgeBack = project([sx, 1.5, -1.5]);
  const ridgeSide = project([-sx, 1.5, 1.5]);
  svgParts += `<path d="M${ridgeVert[0].toFixed(1)},${ridgeVert[1].toFixed(1)} L${corner[0].toFixed(1)},${corner[1].toFixed(1)} L${ridgeBack[0].toFixed(1)},${ridgeBack[1].toFixed(1)} M${corner[0].toFixed(1)},${corner[1].toFixed(1)} L${ridgeSide[0].toFixed(1)},${ridgeSide[1].toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="0.9" stroke-linecap="round" />`;

  return `<svg viewBox="0 0 100 100" class="w-20 h-20 shrink-0 bg-slate-950 rounded-xl border border-slate-800">${svgParts}</svg>`;
}

function makeCaseSvg(c) {
  const scheme = SCHEMES[activeSchemeKey].map;
  const cube = makeSolvedCube(activeSchemeKey).apply(invert(c.algs[0]));

  if (c.set === "OLL" || c.set === "PLL") {
    // Standard top-down 3x3 U face + 12 side strips
    const uGrid = FACE_GRIDS.U;
    const bGrid = FACE_GRIDS.B; // top row 0,1,2 -> right-to-left on top of U is 2,1,0
    const rGrid = FACE_GRIDS.R; // top row 0,1,2 -> top-to-bottom on right of U is 2,1,0
    const fGrid = FACE_GRIDS.F; // top row 0,1,2 -> left-to-right on bottom of U is 0,1,2
    const lGrid = FACE_GRIDS.L; // top row 0,1,2 -> top-to-bottom on left of U is 0,1,2

    const topColor = scheme.U;
    const colorFor = (idx) => {
      const ch = cube.s[idx];
      if (c.set === "OLL") {
        return ch === topColor ? getStickerStyle(topColor).bg : "#334155";
      }
      return getStickerStyle(ch).bg;
    };

    let rects = "";
    // U face 3x3 at offset (14, 14), cell 18x18, gap 2
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 3; col++) {
        const x = 14 + col * 20;
        const y = 14 + r * 20;
        rects += `<rect x="${x}" y="${y}" width="18" height="18" rx="3" fill="${colorFor(uGrid[r * 3 + col])}" />`;
      }
    }
    // Back strip (top): B[2], B[1], B[0]
    [2, 1, 0].forEach((bIdx, col) => {
      rects += `<rect x="${14 + col * 20}" y="4" width="18" height="7" rx="2" fill="${colorFor(bGrid[bIdx])}" />`;
    });
    // Front strip (bottom): F[0], F[1], F[2]
    [0, 1, 2].forEach((fIdx, col) => {
      rects += `<rect x="${14 + col * 20}" y="75" width="18" height="7" rx="2" fill="${colorFor(fGrid[fIdx])}" />`;
    });
    // Left strip: L[0], L[1], L[2]
    [0, 1, 2].forEach((lIdx, row) => {
      rects += `<rect x="4" y="${14 + row * 20}" width="7" height="18" rx="2" fill="${colorFor(lGrid[lIdx])}" />`;
    });
    // Right strip: R[2], R[1], R[0]
    [2, 1, 0].forEach((rIdx, row) => {
      rects += `<rect x="75" y="${14 + row * 20}" width="7" height="18" rx="2" fill="${colorFor(rGrid[rIdx])}" />`;
    });

    return `<svg viewBox="0 0 86 86" class="w-20 h-20 shrink-0 bg-slate-950 rounded-xl p-0.5 border border-slate-800">${rects}</svg>`;
  } else {
    return makeF2l3dSvg(cube, c.slot || "R");
  }
}

let browserFilter = "ALL";
let browserQuery = "";

function renderBrowser() {
  const grid = document.getElementById("browser-grid");
  const q = browserQuery.trim().toLowerCase();
  const filtered = CASES.filter(c => {
    if (browserFilter !== "ALL" && c.set !== browserFilter) return false;
    if (q && !c.name.toLowerCase().includes(q) && !c.algs.some(a => a.toLowerCase().includes(q))) {
      return false;
    }
    return true;
  });

  const badgeCls = {
    F2L: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    OLL: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    PLL: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  };

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center text-sm text-slate-500 py-10">No cases match "${browserQuery}".</div>`;
    return;
  }

  grid.innerHTML = filtered.map((c, idx) => `
    <div class="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-3.5 flex gap-3.5 items-start transition">
      ${makeCaseSvg(c)}
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${badgeCls[c.set]}">${c.set}</span>
          <h3 class="text-xs font-semibold text-white truncate" title="${c.name}">${c.name}</h3>
        </div>
        <div class="mt-1.5 space-y-1">
          ${c.algs.map(a => `<div class="text-[11px] font-mono text-sky-300 bg-slate-950 px-2 py-1 rounded border border-slate-800/80 break-words">${a}</div>`).join("")}
        </div>
        <button data-case-name="${c.name}" data-case-set="${c.set}" class="load-case-btn mt-2.5 w-full py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-sky-600 text-slate-200 hover:text-white transition">
          Load on Cube
        </button>
      </div>
    </div>
  `).join("");

  grid.querySelectorAll(".load-case-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const found = CASES.find(c => c.set === btn.dataset.caseSet && c.name === btn.dataset.caseName);
      if (!found) return;
      stopAnimation();
      pushHistory();
      const randAuf = document.getElementById("browser-random-auf").checked;
      currentCube = makeSolvedCube(activeSchemeKey).apply(invert(found.algs[0]));
      if (randAuf) {
        const k = AUF_ORDER[Math.floor(Math.random() * 4)];
        if (k) currentCube.apply([["U", k]]);
      }
      renderAll();
      switchTab("workbench");
    });
  });
}

// =========================================================================
// 9. CLI OUTPUT & E2E TEST SUITE (lookup.py & test_e2e.py)
// =========================================================================
let cliInitialized = false;

function runLookupCli() {
  const out = [];
  out.push("$ python lookup.py");
  const probs = verify();
  out.push(`${CASES.length} cases loaded; ${probs.length === 0 ? "all verified." : "problems:"}`);
  for (const p of probs) out.push(`  - ${p}`);

  out.push("");
  out.push("Demo: a cube that a U' then T-perm solves, painted in a made-up color scheme");
  const scheme = { U: "W", R: "R", F: "G", D: "Y", L: "O", B: "B" };
  let demo = new Cube().apply(invert("U' R U R' U' R' F R2 U' R' U' R U R' F'"));
  demo = new Cube(demo.s.map(c => scheme[c]));
  out.push(demo.toAsciiString());
  out.push(report(demo));

  out.push("");
  out.push("Demo: only the last layer painted (centers + last layer, rest unknown)");
  const half = new Cube().apply(invert("R U R' U R U2 R'"));
  const part = Cube.blank();
  for (const i of LAST_LAYER) part.s[i] = half.s[i];
  out.push(part.toAsciiString());
  out.push(report(part));

  out.push("");
  out.push("Demo 3: partial F2L pair (centers + 2 corner stickers + 1 edge sticker, rest blank)");
  const f2lFull = new Cube().apply(invert("U' R U R' U2 R U' R'"));
  const f2lPart = Cube.blank();
  const f2lL = f2lFull.letters();
  const fp3 = fp_f2l(f2lL, "R");
  const cIdxs3 = CUBIES_MAP.get(fp3[1][0].join(",")).idxs;
  const eIdxs3 = CUBIES_MAP.get(fp3[2][0].join(",")).idxs;
  f2lPart.s[cIdxs3[0]] = f2lFull.s[cIdxs3[0]];
  f2lPart.s[cIdxs3[1]] = f2lFull.s[cIdxs3[1]];
  f2lPart.s[eIdxs3[0]] = f2lFull.s[eIdxs3[0]];
  out.push(f2lPart.toAsciiString());
  out.push(report(f2lPart));

  return out.join("\n");
}

function runE2eTests() {
  const t0 = performance.now();
  let seed = 1;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const sample6 = (str) => {
    const arr = str.split("");
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  const topOriented = (L) => TOP_FACE.every(i => L[i] === "U");

  const logs = ["$ python test_e2e.py"];
  let bad = 0;
  let n = 0;

  for (const c of CASES) {
    const kind = c.set;
    const alg = parse(c.algs[0]);
    for (const a of AUF_ORDER) {
      const b = kind === "PLL" ? AUF_ORDER[Math.floor(rand() * 4)] : 0;
      const seq = [...AUF[a], ...alg, ...AUF[b]];
      const S = new Cube().apply(invert(seq));
      if (kind === "F2L") {
        const j = Math.floor(rand() * 4);
        if (j) S.apply([["y", j]]);
      }
      const cols = sample6("WYRONG");
      const sch = {};
      FACES.forEach((f, idx) => { sch[f] = cols[idx]; });
      const P = new Cube(S.s.map(ch => sch[ch]));
      const valErrs = P.validate();
      if (valErrs.length > 0) {
        bad++;
        logs.push(`INVALID ${kind} ${c.name}: ${valErrs.join("; ")}`);
        continue;
      }
      const [, res] = identify(P);
      const names = res.map(r => r.name);
      n++;
      const hitIdx = names.indexOf(c.name);
      if (hitIdx === -1) {
        bad++;
        logs.push(`MISSING ${kind} ${c.name} (a=${a}, b=${b}) got=${names.slice(0, 3).join(", ")}`);
        continue;
      }
      const r = res[hitIdx];
      const Q = P.copy();
      if (r.rotate) Q.apply(r.rotate);
      Q.apply(r.algs[0]);
      const L = Q.letters();
      let good;
      if (kind === "PLL") {
        good = Q.is_solved();
      } else if (kind === "OLL") {
        good = topOriented(L) && STICKERS.every(({ pos, normal }, i) => pos[1] >= 1 || L[i] === FACE_OF[normal.join(",")]);
      } else {
        const sl = c.slot || "R";
        good = JSON.stringify(fp_f2l(L, sl)) === JSON.stringify(fp_f2l(new Cube().letters(), sl));
      }
      if (!good) {
        bad++;
        logs.push(`BAD RESULT ${kind} ${c.name} rot='${r.rotate}' alg='${r.algs[0]}'`);
      }
    }
  }
  const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
  logs.push(`${n} lookups, ${bad} failures, ${elapsed}s`);
  return logs.join("\n");
}

function runPartialF2lTests() {
  const t0 = performance.now();
  const f2lCases = CASES.filter(c => c.set === "F2L");
  const scenarios = [
    { label: "Isolated pair on blank cube (3C + 2E)", blankC: 0, blankE: 0 },
    { label: "1 blank corner sticker (2C + 2E)", blankC: 1, blankE: 0 },
    { label: "1 blank edge sticker (3C + 1E)", blankC: 0, blankE: 1 },
    { label: "1 blank corner + 1 blank edge (2C + 1E)", blankC: 1, blankE: 1 },
  ];

  const logs = ["$ Partial F2L Recognition Tests (all 38 F2L cases × 4 blank-sticker scenarios)"];
  let total = 0;
  let failures = 0;

  for (const sc of scenarios) {
    let scPass = 0;
    let scFail = 0;
    for (const c of f2lCases) {
      const slot = c.slot || "R";
      const full = new Cube().apply(invert(c.algs[0]));
      const fullL = full.letters();
      const fp = fp_f2l(fullL, slot);
      const cIdxs = CUBIES_MAP.get(fp[1][0].join(",")).idxs;
      const eIdxs = CUBIES_MAP.get(fp[2][0].join(",")).idxs;

      const part = Cube.blank();
      for (let j = sc.blankC; j < 3; j++) part.s[cIdxs[j]] = full.s[cIdxs[j]];
      for (let j = sc.blankE; j < 2; j++) part.s[eIdxs[j]] = full.s[eIdxs[j]];

      total++;
      const errs = part.validate();
      if (errs.length > 0) {
        scFail++;
        failures++;
        logs.push(`  INVALID ${c.name}: ${errs.join("; ")}`);
        continue;
      }
      const [stg, res] = identify(part);
      const hit = res.find(r => r.name === c.name);
      if (stg !== "F2L" || !hit) {
        scFail++;
        failures++;
        logs.push(`  MISS ${c.name}: stage=${stg}, top=${res.slice(0, 3).map(r => r.name).join(", ")}`);
        continue;
      }
      const check = full.copy();
      if (hit.rotate) check.apply(hit.rotate);
      check.apply(hit.algs[0]);
      const solved = JSON.stringify(fp_f2l(check.letters(), slot)) === JSON.stringify(fp_f2l(new Cube().letters(), slot));
      if (!solved) {
        scFail++;
        failures++;
        logs.push(`  BAD ALG ${c.name}: ${hit.rotate} ${hit.algs[0]}`);
      } else {
        scPass++;
      }
    }
    logs.push(`  [${scFail === 0 ? "PASS" : "FAIL"}] ${sc.label}: ${scPass}/${f2lCases.length}`);
  }
  const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
  logs.push(`${total} partial F2L lookups, ${failures} failures, ${elapsed}s`);
  return logs.join("\n");
}

// =========================================================================
// 9b. TIMER (WCA-style: 15 s inspection, hold-to-ready, penalties, averages)
// =========================================================================
const TM_HOLD_MS = 500;
const TM_STORE_KEY = "cubetool-timer-session-v1";
const tm = {
  state: "idle",      // idle | insPress | inspecting | hold | ready | running
  fromInspection: false,
  insStart: null,     // performance.now() when inspection began (null = not inspecting)
  runStart: 0,
  holdTimer: null,
  raf: null,
  scramble: "",
  solves: [],         // { ms, pen (0 | 2000 | -1 = DNF), scramble, t }
  inspection: true,
  note: "",           // one-off status message (e.g. inspection DNF)
  clearArmed: false,
};

function tmFmt(ms) {
  const cs = Math.floor(ms / 10);
  const m = Math.floor(cs / 6000), s = Math.floor((cs % 6000) / 100);
  const ss = `${s}.${String(cs % 100).padStart(2, "0")}`;
  return m > 0 ? `${m}:${ss.padStart(5, "0")}` : ss;
}
const tmValue = (sv) => sv.pen === -1 ? Infinity : sv.ms + sv.pen;
const tmFmtSolve = (sv) => sv.pen === -1 ? "DNF" : tmFmt(sv.ms + sv.pen) + (sv.pen ? "+" : "");
const tmFmtVal = (v) => v === null ? "–" : (v === Infinity ? "DNF" : tmFmt(Math.round(v / 10) * 10));

// WCA-style average: drop the best and worst `trim` results; any DNF left in the kept results => DNF
function tmAvg(vals, trim) {
  const kept = [...vals].sort((a, b) => a - b).slice(trim, vals.length - trim);
  if (kept.some(v => v === Infinity)) return Infinity;
  return kept.reduce((a, b) => a + b, 0) / kept.length;
}
function tmWindowAvg(n, trim, end) { // average of the n solves ending at index `end`
  if (end + 1 < n) return null;
  return tmAvg(tm.solves.slice(end + 1 - n, end + 1).map(tmValue), trim);
}
function tmBestWindow(n, trim) {
  let best = null;
  for (let i = n - 1; i < tm.solves.length; i++) {
    const v = tmWindowAvg(n, trim, i);
    if (v !== Infinity && (best === null || v < best)) best = v;
  }
  return best;
}

function tmGenScramble(len = 20) {
  const axes = [["U", "D"], ["R", "L"], ["F", "B"]];
  const out = [];
  let lastAxis = -1;
  while (out.length < len) {
    const a = Math.floor(Math.random() * 3);
    if (a === lastAxis) continue;
    lastAxis = a;
    const face = axes[a][Math.floor(Math.random() * 2)];
    out.push(face + ["", "'", "2"][Math.floor(Math.random() * 3)]);
  }
  return out.join(" ");
}
function tmNewScramble() {
  tm.scramble = tmGenScramble();
  document.getElementById("tm-scramble").textContent = tm.scramble;
  tmRenderPreview();
}
function tmRenderPreview() {
  const cube = makeSolvedCube("wca").apply(tm.scramble); // WCA orientation: white on top, green in front, whatever the workbench scheme is
  const cell = (idx) => {
    const st = getStickerStyle(cube.s[idx]);
    return `<div style="background:${st ? st.bg : "#1e293b"}" class="aspect-square rounded-[2px]"></div>`;
  };
  const face = (f) => `<div class="grid grid-cols-3 gap-[2px] p-[2px] bg-slate-950 rounded">${FACE_GRIDS[f].map(cell).join("")}</div>`;
  const slot = (f) => f ? face(f) : "<div></div>";
  const rows = [[null, "U", null, null], ["L", "F", "R", "B"], [null, "D", null, null]];
  document.getElementById("tm-preview").innerHTML =
    `<div class="grid grid-cols-4 gap-1">${rows.flat().map(slot).join("")}</div>`;
}

function tmSave() {
  try {
    localStorage.setItem(TM_STORE_KEY, JSON.stringify({ solves: tm.solves, inspection: tm.inspection }));
  } catch (e) { /* storage unavailable: keep going without saving */ }
}
function tmLoad() {
  try {
    const data = JSON.parse(localStorage.getItem(TM_STORE_KEY) || "null");
    if (data && Array.isArray(data.solves)) {
      tm.solves = data.solves.filter(s => s && typeof s.ms === "number" && [0, 2000, -1].includes(s.pen));
      tm.inspection = data.inspection !== false;
    }
  } catch (e) { /* ignore corrupt or unavailable storage */ }
}

// ---- rendering ----
function tmStatusText(elapsed) {
  switch (tm.state) {
    case "running": return "Press any key (or tap) to stop";
    case "hold": return "Keep holding…";
    case "ready": return "Release to start";
    case "inspecting": {
      let extra = "";
      if (elapsed >= 12000 && elapsed < 13000) extra = " · 12 seconds!";
      else if (elapsed >= 8000 && elapsed < 9000) extra = " · 8 seconds!";
      return `Inspecting — hold Space until it turns green, then release · Esc cancels${extra}`;
    }
    default:
      if (tm.note) return tm.note;
      return tm.inspection
        ? "Press Space to start inspection (or tap here)"
        : "Hold Space until it turns green, then release to start (or press and hold here)";
  }
}
function tmRenderDisplay() {
  const display = document.getElementById("tm-display");
  const statusEl = document.getElementById("tm-status");
  const now = performance.now();
  let elapsed = 0;
  let text;
  if (tm.state === "running") {
    text = tmFmt(now - tm.runStart);
  } else if (tm.insStart !== null) {
    elapsed = now - tm.insStart;
    text = elapsed < 15000 ? String(Math.ceil((15000 - elapsed) / 1000)) : "+2";
  } else if (tm.solves.length) {
    text = tmFmtSolve(tm.solves[tm.solves.length - 1]);
  } else {
    text = "0.00";
  }
  display.textContent = text;
  let color = "text-slate-100";
  if (tm.state === "hold") color = "text-rose-500";
  else if (tm.state === "ready") color = "text-emerald-400";
  else if (tm.insStart !== null) color = elapsed >= 15000 ? "text-rose-400" : "text-amber-300";
  display.className = `font-mono font-semibold tabular-nums text-7xl sm:text-8xl leading-none ${color}`;
  statusEl.textContent = tmStatusText(elapsed);

  // Difference from the previous solve: negative = faster, positive = slower
  const deltaEl = document.getElementById("tm-delta");
  const n = tm.solves.length;
  let deltaText = "", deltaColor = "text-slate-500";
  if ((tm.state === "idle" || tm.state === "insPress") && tm.insStart === null && n >= 2) {
    const cur = tmValue(tm.solves[n - 1]), prev = tmValue(tm.solves[n - 2]);
    if (cur !== Infinity && prev !== Infinity) {
      const cs = Math.round((cur - prev) / 10); // whole centiseconds
      deltaText = `(${cs < 0 ? "-" : "+"}${tmFmt(Math.abs(cs) * 10)})`;
      deltaColor = cs < 0 ? "text-emerald-400/80" : (cs > 0 ? "text-rose-400/80" : "text-slate-500");
    }
  }
  deltaEl.textContent = deltaText;
  deltaEl.className = `font-mono tabular-nums text-xl sm:text-2xl ${deltaColor}`;
}
function tmTick() {
  tm.raf = null;
  if (tm.insStart !== null && performance.now() - tm.insStart >= 17000) { tmInspectionDNF(); return; }
  tmRenderDisplay();
  if (tm.state === "running" || tm.insStart !== null) tm.raf = requestAnimationFrame(tmTick);
}
function tmStartLoop() { if (tm.raf === null) tm.raf = requestAnimationFrame(tmTick); }

function tmRenderStats() {
  const n = tm.solves.length;
  const finite = tm.solves.map(tmValue).filter(v => v !== Infinity);
  const best = finite.length ? Math.min(...finite) : null;
  const mean = finite.length ? finite.reduce((a, b) => a + b, 0) / finite.length : null;
  const rows = [
    ["Current", n ? tmFmtVal(tmValue(tm.solves[n - 1])) : "–"],
    ["Best", tmFmtVal(best)],
    ["mo3", tmFmtVal(tmWindowAvg(3, 0, n - 1))],
    ["Best mo3", tmFmtVal(tmBestWindow(3, 0))],
    ["ao5", tmFmtVal(tmWindowAvg(5, 1, n - 1))],
    ["Best ao5", tmFmtVal(tmBestWindow(5, 1))],
    ["ao12", tmFmtVal(tmWindowAvg(12, 1, n - 1))],
    ["Best ao12", tmFmtVal(tmBestWindow(12, 1))],
    ["Mean", tmFmtVal(mean)],
    ["Solves", `${finite.length}/${n}`],
  ];
  document.getElementById("tm-stats").innerHTML = rows.map(([k, v]) =>
    `<dt class="text-slate-500">${k}</dt><dd class="text-slate-100 text-right">${v}</dd>`).join("");
}
function tmRenderList() {
  const list = document.getElementById("tm-list");
  const n = tm.solves.length;
  document.getElementById("tm-count").textContent = n ? `(${n})` : "";
  list.innerHTML = n ? tm.solves.map((sv, i) => {
    const shown = sv.pen === -1 ? `DNF <span class="text-slate-500">(${tmFmt(sv.ms)})</span>` : tmFmtSolve(sv);
    return `<li class="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-slate-950/60 border border-slate-800/80" title="${sv.scramble ? sv.scramble : ""}">
      <span class="text-slate-500 w-8">${i + 1}.</span>
      <span class="flex-1 text-slate-100">${shown}</span>
      <button data-tm-act="plus2" data-i="${i}" class="px-1.5 rounded text-[10px] ${sv.pen === 2000 ? "bg-amber-500/25 text-amber-200" : "bg-slate-800 text-slate-400 hover:text-slate-200"}">+2</button>
      <button data-tm-act="dnf" data-i="${i}" class="px-1.5 rounded text-[10px] ${sv.pen === -1 ? "bg-rose-500/25 text-rose-200" : "bg-slate-800 text-slate-400 hover:text-slate-200"}">DNF</button>
      <button data-tm-act="del" data-i="${i}" class="px-1.5 rounded text-[10px] bg-slate-800 text-slate-400 hover:text-rose-300" title="Delete">✕</button>
    </li>`;
  }).reverse().join("") : `<li class="text-slate-500 px-1">No solves yet.</li>`;
  for (const id of ["tm-last-plus2", "tm-last-dnf", "tm-last-del", "tm-clear"]) {
    document.getElementById(id).disabled = n === 0;
  }
  const clearBtn = document.getElementById("tm-clear");
  clearBtn.textContent = tm.clearArmed ? "Sure?" : "Clear";
}
function tmRenderAll() { tmRenderDisplay(); tmRenderStats(); tmRenderList(); }

// ---- solve bookkeeping ----
function tmRecord(ms, pen) {
  tm.solves.push({ ms, pen, scramble: tm.scramble, t: Date.now() });
  tm.clearArmed = false;
  tmSave();
  tmNewScramble();
  tmRenderAll();
}
function tmSetPenalty(i, pen) {
  const sv = tm.solves[i];
  if (!sv) return;
  sv.pen = sv.pen === pen ? 0 : pen; // clicking the active penalty clears it
  tmSave();
  tmRenderAll();
}
function tmDelete(i) {
  if (!tm.solves[i]) return;
  tm.solves.splice(i, 1);
  tmSave();
  tmRenderAll();
}

// ---- state machine (keyboard Space / pointer on the pad) ----
function tmClearHold() { if (tm.holdTimer !== null) { clearTimeout(tm.holdTimer); tm.holdTimer = null; } }
function tmBeginHold(fromInspection) {
  tm.fromInspection = fromInspection;
  tm.state = "hold";
  tmClearHold();
  tm.holdTimer = setTimeout(() => {
    tm.holdTimer = null;
    if (tm.state === "hold") { tm.state = "ready"; tmRenderDisplay(); }
  }, TM_HOLD_MS);
  tmRenderDisplay();
}
function tmPress() {
  tm.note = "";
  if (tm.state === "running") { tmStop(); return; }
  if (tm.state === "idle") {
    if (tm.inspection) { tm.state = "insPress"; tmRenderDisplay(); }
    else tmBeginHold(false);
  } else if (tm.state === "inspecting") {
    tmBeginHold(true);
  }
}
function tmRelease() {
  if (tm.state === "insPress") {
    tm.state = "inspecting";
    tm.insStart = performance.now();
    tmRenderDisplay();
    tmStartLoop();
  } else if (tm.state === "hold") {
    tmClearHold();
    tm.state = tm.fromInspection ? "inspecting" : "idle"; // let go too early: back to waiting
    tmRenderDisplay();
  } else if (tm.state === "ready") {
    tmStartSolve();
  }
}
function tmStartSolve() {
  tmClearHold();
  const insElapsed = tm.insStart !== null ? performance.now() - tm.insStart : 0;
  tm.pendingPen = insElapsed > 15000 ? 2000 : 0; // started between 15 s and 17 s: +2
  tm.insStart = null;
  tm.state = "running";
  tm.runStart = performance.now();
  tmRenderDisplay();
  tmStartLoop();
}
function tmStop() {
  const ms = Math.floor((performance.now() - tm.runStart) / 10) * 10;
  tm.state = "idle";
  tmRecord(ms, tm.pendingPen || 0);
}
function tmInspectionDNF() {
  tmClearHold();
  tm.insStart = null;
  tm.state = "idle";
  tm.note = "Inspection went past 17 s: DNF";
  tmRecord(0, -1);
}
function tmCancel() {
  tmClearHold();
  tm.insStart = null;
  tm.state = "idle";
  tm.note = "";
  tmRenderDisplay();
}
function tmOnShow() {
  tmRenderPreview();
  tmRenderAll();
}

function tmInit() {
  tmLoad();
  const insBox = document.getElementById("tm-inspection");
  insBox.checked = tm.inspection;
  insBox.addEventListener("change", () => { tm.inspection = insBox.checked; tmSave(); tmRenderDisplay(); });
  document.getElementById("tm-new-scramble").addEventListener("click", () => { tmNewScramble(); });

  const timerVisible = () => !document.getElementById("tab-timer").classList.contains("hidden");
  const isTypingTarget = (t) => t && (t.tagName === "TEXTAREA" || t.tagName === "SELECT" ||
    (t.tagName === "INPUT" && t.type !== "checkbox") || t.isContentEditable);

  document.addEventListener("keydown", (e) => {
    if (!timerVisible() || isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Space") {
      e.preventDefault();          // keeps Space from clicking a focused button/checkbox
      if (!e.repeat) tmPress();
    } else if (e.key === "Escape") {
      tmCancel();
    } else if (tm.state === "running" && !e.repeat && !["Shift", "Control", "Alt", "Meta"].includes(e.key)) {
      e.preventDefault();
      tmStop();
    }
  });
  document.addEventListener("keyup", (e) => {
    if (!timerVisible() || isTypingTarget(e.target)) return;
    if (e.code === "Space") { e.preventDefault(); tmRelease(); }
  });

  const pad = document.getElementById("tm-pad");
  pad.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    try { pad.setPointerCapture(e.pointerId); } catch (err) { /* not critical */ }
    tmPress();
  });
  pad.addEventListener("pointerup", () => tmRelease());
  pad.addEventListener("pointercancel", () => tmRelease());

  document.getElementById("tm-list").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tm-act]");
    if (!btn) return;
    const i = parseInt(btn.dataset.i, 10);
    const act = btn.dataset.tmAct;
    if (act === "plus2") tmSetPenalty(i, 2000);
    else if (act === "dnf") tmSetPenalty(i, -1);
    else if (act === "del") tmDelete(i);
  });
  const last = () => tm.solves.length - 1;
  document.getElementById("tm-last-plus2").addEventListener("click", () => tmSetPenalty(last(), 2000));
  document.getElementById("tm-last-dnf").addEventListener("click", () => tmSetPenalty(last(), -1));
  document.getElementById("tm-last-del").addEventListener("click", () => tmDelete(last()));
  document.getElementById("tm-clear").addEventListener("click", () => {
    if (!tm.clearArmed) { tm.clearArmed = true; tmRenderList(); return; }
    tm.solves = [];
    tm.clearArmed = false;
    tmSave();
    tmRenderAll();
  });

  tmNewScramble();
  tmRenderAll();
}

// =========================================================================
// 10. NAVIGATION & EVENT WIRING
// =========================================================================
function switchTab(tabName) {
  document.querySelectorAll(".tab-panel").forEach(panel => {
    panel.classList.toggle("hidden", panel.id !== `tab-${tabName}`);
  });
  document.querySelectorAll(".tab-btn").forEach(btn => {
    const active = btn.dataset.tab === tabName;
    btn.className = active
      ? "tab-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white transition"
      : "tab-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/80 transition";
  });
  if (tabName === "timer") tmOnShow(); else tmCancel();
  if (tabName === "browser") {
    renderBrowser();
  }
  if (tabName === "cli" && !cliInitialized) {
    cliInitialized = true;
    document.getElementById("cli-terminal").textContent = runLookupCli();
  }
}

function initEvents() {
  // Tabs
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // 3D Orbit Dragging (Mouse + Touch) + Click-to-Paint / Click-to-Twist/Flip
  const scene = document.getElementById("cube-scene");
  let dragging3D = false, dragMoved = false, dragStartX = 0, dragStartY = 0, lastX = 0, lastY = 0;
  let downSticker3D = null;

  // Shift+drag on a sticker turns the layer under it. Works out which axis the drag
  // follows on screen (using the current view angles) and which way it points.
  let layerDragActive = false, layerDragDone = false;
  const layerMoveFromDrag = (idx, dx, dy) => {
    const { pos, normal } = STICKERS[idx];
    const k = normal.findIndex(v => v !== 0);
    const rx = rotX * Math.PI / 180, ry = rotY * Math.PI / 180;
    const project = (v) => { // cube coords (y up) -> screen (y down), orthographic, same order as the CSS transform
      const X = v[0], Y = -v[1], Z = v[2];
      const x1 = X * Math.cos(ry) + Z * Math.sin(ry);
      const z1 = -X * Math.sin(ry) + Z * Math.cos(ry);
      return [x1, Y * Math.cos(rx) - z1 * Math.sin(rx)];
    };
    const dlen = Math.hypot(dx, dy);
    let best = null;
    for (let a = 0; a < 3; a++) {
      if (a === k) continue;
      const e = [0, 0, 0]; e[a] = 1;
      const sc = project(_cross(e, normal)); // on-screen direction of a +90° turn about axis a
      const slen = Math.hypot(sc[0], sc[1]);
      if (slen < 0.15) continue;
      const dot = (sc[0] * dx + sc[1] * dy) / (slen * dlen);
      if (best === null || Math.abs(dot) > Math.abs(best.dot)) best = { a, dot };
    }
    if (best === null) return null;
    const sigma = best.dot >= 0 ? 1 : -1; // +1 = right-handed quarter turn about +axis
    const layer = pos[best.a];
    const a = best.a;
    let name, cw; // cw: does sigma give the clockwise (unprimed) move?
    if (layer === 1) { name = ["R", "U", "F"][a]; cw = sigma === -1; }
    else if (layer === -1) { name = ["L", "D", "B"][a]; cw = sigma === 1; }
    else { name = ["M", "E", "S"][a]; cw = a === 2 ? sigma === -1 : sigma === 1; }
    return cw ? name : name + "'";
  };

  const startDrag = (x, y, target) => {
    dragging3D = true;
    dragMoved = false;
    dragStartX = x; dragStartY = y;
    lastX = x; lastY = y;
    const el = target && target.closest ? target.closest("[data-sticker-idx]") : null;
    downSticker3D = el ? parseInt(el.dataset.stickerIdx, 10) : null;
  };
  const moveDrag = (x, y) => {
    if (!dragging3D) return;
    if (layerDragActive) {
      const dx = x - dragStartX, dy = y - dragStartY;
      const dist = Math.hypot(dx, dy);
      if (dist > 5) dragMoved = true; // never paint after a layer drag attempt
      if (layerDragDone || dist < 14) return;
      layerDragDone = true;
      const mv = layerMoveFromDrag(downSticker3D, dx, dy);
      if (mv) {
        stopAnimation();
        pushHistory();
        currentCube.apply(mv);
        renderAll();
      }
      return;
    }
    if (!dragMoved) {
      if (Math.hypot(x - dragStartX, y - dragStartY) <= 5) return;
      dragMoved = true;
      lastX = x; lastY = y;
      return;
    }
    rotY += (x - lastX) * 0.65;
    rotX -= (y - lastY) * 0.65;
    rotX = Math.max(-85, Math.min(85, rotX));
    lastX = x; lastY = y;
    update3DTransform(false);
  };
  const endDrag = (shiftKey = false) => {
    if (dragging3D && !dragMoved && downSticker3D !== null) {
      if (activeTool === "paint") {
        if (currentCube.s[downSticker3D] !== activeBrush) {
          stopAnimation();
          pushHistory();
          currentCube.s[downSticker3D] = activeBrush;
          renderAll();
        }
      } else {
        applyPieceTool(downSticker3D, shiftKey);
      }
    }
    dragging3D = false;
    downSticker3D = null;
    layerDragActive = false;
    layerDragDone = false;
  };

  scene.addEventListener("mousedown", e => {
    if (e.button !== 0) return;
    startDrag(e.clientX, e.clientY, e.target);
    layerDragActive = e.shiftKey && downSticker3D !== null;
    layerDragDone = false;
  });
  window.addEventListener("mousemove", e => moveDrag(e.clientX, e.clientY));
  window.addEventListener("mouseup", e => endDrag(e.shiftKey));

  scene.addEventListener("mouseover", e => {
    if (activeTool === "paint") return;
    const el = e.target.closest("[data-sticker-idx]");
    setHoveredCubie(el ? parseInt(el.dataset.stickerIdx, 10) : null);
  });
  scene.addEventListener("mouseleave", () => setHoveredCubie(null));
  scene.addEventListener("contextmenu", e => {
    if (activeTool === "paint") return;
    const el = e.target.closest("[data-sticker-idx]");
    if (!el) return;
    e.preventDefault();
    applyPieceTool(parseInt(el.dataset.stickerIdx, 10), true);
  });

  scene.addEventListener("touchstart", e => {
    if (e.touches.length === 1) startDrag(e.touches[0].clientX, e.touches[0].clientY, e.target);
  }, { passive: true });
  window.addEventListener("touchmove", e => {
    if (dragging3D && e.touches.length === 1) moveDrag(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener("touchend", () => endDrag(false));

  document.getElementById("btn-reset-view").addEventListener("click", () => {
    rotX = -26; rotY = -36;
    update3DTransform(true);
  });

  document.getElementById("btn-toggle-labels").addEventListener("click", (e) => {
    showLetters = !showLetters;
    e.target.textContent = `Letters: ${showLetters ? "On" : "Off"}`;
    render3DCube();
    render2DNet();
  });

  // 2D Net Painting & Twist/Flip
  const netContainer = document.getElementById("net-container");
  const paintTarget = (target) => {
    const el = target.closest("[data-sticker-idx]");
    if (!el) return;
    const idx = parseInt(el.dataset.stickerIdx, 10);
    if (currentCube.s[idx] !== activeBrush) {
      stopAnimation();
      currentCube.s[idx] = activeBrush;
      renderAll();
    }
  };

  netContainer.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const el = e.target.closest("[data-sticker-idx]");
    if (!el) return;
    if (activeTool === "paint") {
      pushHistory();
      isPainting = true;
      paintTarget(e.target);
    } else {
      applyPieceTool(parseInt(el.dataset.stickerIdx, 10), e.shiftKey);
    }
  });
  netContainer.addEventListener("mouseover", (e) => {
    if (activeTool === "paint") {
      if (isPainting) paintTarget(e.target);
    } else {
      const el = e.target.closest("[data-sticker-idx]");
      setHoveredCubie(el ? parseInt(el.dataset.stickerIdx, 10) : null);
    }
  });
  netContainer.addEventListener("mouseleave", () => setHoveredCubie(null));
  netContainer.addEventListener("contextmenu", (e) => {
    if (activeTool === "paint") return;
    const el = e.target.closest("[data-sticker-idx]");
    if (!el) return;
    e.preventDefault();
    applyPieceTool(parseInt(el.dataset.stickerIdx, 10), true);
  });
  window.addEventListener("mouseup", () => { isPainting = false; });

  // Color Scheme Switcher
  document.getElementById("scheme-select").addEventListener("change", (e) => {
    const oldMap = SCHEMES[activeSchemeKey].map;
    const newKey = e.target.value;
    const newMap = SCHEMES[newKey].map;
    const oldToFace = {};
    for (const [f, ch] of Object.entries(oldMap)) oldToFace[ch] = f;

    // Remap current cube stickers if they belong to the old scheme
    currentCube.s = currentCube.s.map(ch => {
      if (ch === null) return null;
      return ch in oldToFace ? newMap[oldToFace[ch]] : ch;
    });
    if (activeBrush !== null && activeBrush in oldToFace) {
      activeBrush = newMap[oldToFace[activeBrush]];
    }
    activeSchemeKey = newKey;
    renderPalette();
    renderAll();
    if (!document.getElementById("tab-browser").classList.contains("hidden")) {
      renderBrowser();
    }
  });

  // Presets
  document.querySelectorAll(".preset-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      stopAnimation();
      pushHistory();
      const p = btn.dataset.preset;
      const m = SCHEMES[activeSchemeKey].map;
      if (p === "solved") {
        currentCube = makeSolvedCube(activeSchemeKey);
      } else if (p === "blank") {
        currentCube = Cube.blank(m);
      } else if (p === "ll-only") {
        const base = Cube.blank(m);
        for (const i of LAST_LAYER) base.s[i] = currentCube.s[i];
        currentCube = base;
      } else if (p === "scramble") {
        currentCube = makeSolvedCube(activeSchemeKey).apply(scramble(25));
      } else if (p === "demo1") {
        activeSchemeKey = "wca";
        document.getElementById("scheme-select").value = "wca";
        activeBrush = SCHEMES.wca.map.U;
        renderPalette();
        currentCube = makeSolvedCube("wca").apply(invert("U' R U R' U' R' F R2 U' R' U' R U R' F'"));
      } else if (p === "demo2") {
        const half = makeSolvedCube(activeSchemeKey).apply(invert("R U R' U R U2 R'"));
        const part = Cube.blank(m);
        for (const i of LAST_LAYER) part.s[i] = half.s[i];
        currentCube = part;
      } else if (p === "demo-f2l") {
        const full = makeSolvedCube(activeSchemeKey).apply(invert("U' R U R' U2 R U' R'"));
        const fp = fp_f2l(full.letters(), "R");
        const cIdxs = CUBIES_MAP.get(fp[1][0].join(",")).idxs;
        const eIdxs = CUBIES_MAP.get(fp[2][0].join(",")).idxs;
        const part = Cube.blank(m);
        part.s[cIdxs[0]] = full.s[cIdxs[0]];
        part.s[cIdxs[1]] = full.s[cIdxs[1]];
        part.s[eIdxs[0]] = full.s[eIdxs[0]];
        currentCube = part;
      }
      showAllMatches = false;
      renderAll();
    });
  });

  // Stage Override Pills (Auto | F2L | OLL | PLL)
  document.querySelectorAll(".stage-override-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.stage;
      stageOverride = val === "AUTO" ? null : val;
      showAllMatches = false;
      document.querySelectorAll(".stage-override-btn").forEach(b => {
        b.className = b.dataset.stage === val
          ? "stage-override-btn px-2 py-0.5 rounded-md bg-sky-600 text-white font-semibold transition"
          : "stage-override-btn px-2 py-0.5 rounded-md text-slate-400 hover:text-slate-200 transition";
      });
      renderStatusAndLookup();
    });
  });

  // Algorithm Input Bar
  const algInput = document.getElementById("alg-input");
  document.getElementById("btn-apply-alg").addEventListener("click", () => {
    stopAnimation();
    try {
      const toks = parse(algInput.value);
      if (toks.length === 0) return;
      hideAlgError();
      pushHistory();
      currentCube.apply(toks);
      renderAll();
    } catch (e) { showAlgError(e.message); }
  });

  document.getElementById("btn-apply-inv").addEventListener("click", () => {
    stopAnimation();
    try {
      const toks = parse(algInput.value);
      if (toks.length === 0) return;
      hideAlgError();
      pushHistory();
      currentCube.apply(invert(toks));
      renderAll();
    } catch (e) { showAlgError(e.message); }
  });

  document.getElementById("btn-animate-alg").addEventListener("click", () => {
    animateSequence(algInput.value);
  });

  document.getElementById("btn-stop-anim").addEventListener("click", stopAnimation);

  // Keyboard shortcuts: Y/O/G/W/R/B pick a color, Backspace/Delete/. pick the eraser,
  // Q = twist/flip counter-clockwise tool, E = twist/flip clockwise tool.
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.getElementById("tab-workbench").classList.contains("hidden")) return; // only on the Workbench tab
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

    if (key === "Backspace" || key === "Delete" || key === ".") {
      e.preventDefault();
      activeTool = "paint";
      activeBrush = null;
    } else if (key === "q" || key === "e") {
      e.preventDefault();
      activeTool = key === "q" ? "twist-ccw" : "twist-cw";
    } else if (key >= "1" && key <= "6" && key.length === 1) {
      e.preventDefault();
      activeTool = "paint";
      activeBrush = SCHEMES[activeSchemeKey].map[paletteFaces()[Number(key) - 1]];
    } else if (COLOR_KEYS[key]) {
      const ch = brushForColorKey(key);
      if (ch === null) return;
      e.preventDefault();
      activeTool = "paint";
      activeBrush = ch;
    } else {
      return;
    }
    renderPalette();
    render3DCube();
  });

  document.querySelectorAll(".undo-btn").forEach(btn => btn.addEventListener("click", () => {
    stopAnimation();
    if (historyStack.length === 0) return;
    currentCube = historyStack.pop();
    syncUndoButtons();
    renderAll();
  }));

  document.getElementById("btn-toggle-extra-moves").addEventListener("click", (e) => {
    const extra = document.getElementById("moves-extra");
    const hidden = extra.classList.toggle("hidden");
    e.target.textContent = hidden ? "Show Wide / Slice / Rotations" : "Hide Wide / Slice / Rotations";
  });

  // Copy Live Report
  document.getElementById("btn-copy-report").addEventListener("click", (e) => {
    const text = document.getElementById("live-report-output").textContent;
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    e.target.textContent = "Copied!";
    setTimeout(() => { e.target.textContent = "Copy"; }, 1200);
  });

  // Browser Filters
  document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      browserFilter = btn.dataset.filter;
      document.querySelectorAll(".filter-btn").forEach(b => {
        b.className = b.dataset.filter === browserFilter
          ? "filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white"
          : "filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700";
      });
      renderBrowser();
    });
  });

  document.getElementById("browser-search").addEventListener("input", (e) => {
    browserQuery = e.target.value;
    renderBrowser();
  });

  // CLI Buttons
  const cliTerm = document.getElementById("cli-terminal");
  document.getElementById("btn-run-lookup-cli").addEventListener("click", () => {
    cliTerm.textContent = runLookupCli();
  });
  document.getElementById("btn-run-e2e").addEventListener("click", () => {
    cliTerm.textContent = "$ python test_e2e.py\nRunning 464 randomized lookups across all 116 cases...";
    setTimeout(() => {
      cliTerm.textContent = runE2eTests();
    }, 30);
  });
  document.getElementById("btn-run-partial-f2l").addEventListener("click", () => {
    cliTerm.textContent = "$ Running partial F2L tests across all 38 F2L cases...";
    setTimeout(() => {
      cliTerm.textContent = runPartialF2lTests();
    }, 30);
  });
  document.getElementById("btn-clear-cli").addEventListener("click", () => {
    cliTerm.textContent = "";
  });
}

// Boot
window.addEventListener("DOMContentLoaded", () => {
  const probs = verify();
  const badge = document.getElementById("verify-badge");
  if (probs.length === 0) {
    badge.textContent = `${CASES.length} cases verified`;
    badge.className = "text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30";
  } else {
    badge.textContent = `${probs.length} verify issues`;
    badge.className = "text-xs font-medium px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30";
  }

  buildMovePads();
  renderPalette();
  initEvents();
  tmInit();
  renderAll();
});
