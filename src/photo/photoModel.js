// Local photo analysis: color-based foreground mask, components and a volumetric mesh.
// Everything runs in the browser. No network, no model provider, no identity checks.

const dist2 = (a, b, c, r, g, bl) => {
  const dr = a - r, dg = b - g, db = c - bl;
  return dr * dr + dg * dg + db * db;
};

function backgroundClusters(data, width, height, samples = 700, k = 6) {
  const pts = [];
  const stepX = Math.max(1, Math.floor(width / 28)), stepY = Math.max(1, Math.floor(height / 28));
  const border = Math.max(2, Math.round(Math.min(width, height) * 0.035));
  const add = (x, y) => { const i = (y * width + x) * 4; pts.push([data[i], data[i + 1], data[i + 2]]); };
  for (let x = 0; x < width; x += stepX) { for (let b = 0; b < border; b += Math.max(1, Math.floor(border / 3))) { add(x, b); add(x, height - 1 - b); } }
  for (let y = 0; y < height; y += stepY) { for (let b = 0; b < border; b += Math.max(1, Math.floor(border / 3))) { add(b, y); add(width - 1 - b, y); } }
  if (!pts.length) return [[0, 0, 0]];
  // k-means++ style spread: start with the mean, then repeatedly add the farthest border sample.
  let centers = [pts[Math.floor(pts.length / 2)].slice()];
  while (centers.length < k && centers.length < pts.length) {
    let best = null, bestD = -1;
    for (const p of pts) {
      let d = Infinity;
      for (const c of centers) d = Math.min(d, dist2(p[0], p[1], p[2], c[0], c[1], c[2]));
      if (d > bestD) { bestD = d; best = p; }
    }
    if (!best || bestD < 400) break;
    centers.push(best.slice());
  }
  for (let it = 0; it < 4; it++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const p of pts) {
      let bi = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = dist2(p[0], p[1], p[2], centers[c][0], centers[c][1], centers[c][2]);
        if (d < bd) { bd = d; bi = c; }
      }
      sums[bi][0] += p[0]; sums[bi][1] += p[1]; sums[bi][2] += p[2]; sums[bi][3]++;
    }
    centers = centers.map((c, i) => sums[i][3] ? [sums[i][0] / sums[i][3], sums[i][1] / sums[i][3], sums[i][2] / sums[i][3]] : c);
  }
  return centers;
}

// Foreground = pixels whose color is far enough from the border background colors.
export function segmentForeground(image, opts = {}) {
  const { width, height, data } = image;
  const tolerance = Math.max(4, Number(opts.tolerance) || 32);
  const tol2 = tolerance * tolerance;
  const centers = backgroundClusters(data, width, height);
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      let d = Infinity;
      for (const c of centers) d = Math.min(d, dist2(r, g, b, c[0], c[1], c[2]));
      if (d > tol2) mask[y * width + x] = 1;
    }
  }
  return mask;
}

// Connected foreground regions; each region is a candidate person the user can pick.
export function findComponents(mask, width, height, minAreaRatio = 0.004) {
  const label = new Int32Array(width * height).fill(-1);
  const all = [];
  const stack = new Int32Array(width * height);
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start] !== -1) continue;
    const id = all.length;
    let area = 0, minX = width, minY = height, maxX = 0, maxY = 0;
    let sp = 0;
    stack[sp++] = start; label[start] = id;
    while (sp) {
      const p = stack[--sp];
      const x = p % width, y = (p / width) | 0;
      area++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (x > 0 && mask[p - 1] && label[p - 1] === -1) { label[p - 1] = id; stack[sp++] = p - 1; }
      if (x < width - 1 && mask[p + 1] && label[p + 1] === -1) { label[p + 1] = id; stack[sp++] = p + 1; }
      if (y > 0 && mask[p - width] && label[p - width] === -1) { label[p - width] = id; stack[sp++] = p - width; }
      if (y < height - 1 && mask[p + width] && label[p + width] === -1) { label[p + width] = id; stack[sp++] = p + width; }
    }
    all.push({ id, area, minX, minY, maxX, maxY });
  }
  const minArea = Math.max(1, Math.round(width * height * minAreaRatio));
  const kept = all.filter((c) => c.area >= minArea).sort((a, b) => b.area - a.area);
  return { label, components: kept, totalArea: width * height };
}

export function maskFromComponents(label, width, height, components, selectedIds) {
  const wanted = new Set(selectedIds);
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) {
    const l = label[i];
    if (l >= 0 && wanted.has(l)) mask[i] = 1;
  }
  return mask;
}

export function paintMask(mask, width, height, cx, cy, radius, add = true) {
  const r = Math.max(1, radius), r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(height - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2) mask[y * width + x] = add ? 1 : 0;
    }
  }
}

// Distance (in pixels) from each inside pixel to the nearest outside pixel (BFS).
export function distanceInside(mask, width, height) {
  const dist = new Uint16Array(width * height).fill(0xffff);
  const queue = new Int32Array(width * height);
  let head = 0, tail = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (!mask[p]) continue;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || !mask[p - 1] || !mask[p + 1] || !mask[p - width] || !mask[p + width]) {
        dist[p] = 0; queue[tail++] = p;
      }
    }
  }
  while (head < tail) {
    const p = queue[head++];
    const x = p % width, y = (p / width) | 0, d = dist[p] + 1;
    const visit = (q) => { if (mask[q] && dist[q] > d) { dist[q] = d; queue[tail++] = q; } };
    if (x > 0) visit(p - 1); if (x < width - 1) visit(p + 1);
    if (y > 0) visit(p - width); if (y < height - 1) visit(p + width);
  }
  return dist;
}

export function maskBounds(mask, width, height) {
  let minX = width, minY = height, maxX = -1, maxY = -1, area = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!mask[y * width + x]) continue;
    area++;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (!area) return null;
  return { minX, minY, maxX, maxY, area, w: maxX - minX + 1, h: maxY - minY + 1 };
}

// Build a closed, textured 3D relief from the mask (front + back sheets with depth from the
// silhouette) and split it into body parts with pivot points for a small joint rig.
export function buildPhotoMesh({ mask, width, height, grid = 64, heightUnits = 1.35, depthScale = 0.62, sideRatio = 1 }) {
  const bounds = maskBounds(mask, width, height);
  if (!bounds) throw new Error('The mask is empty. Select a person or paint the mask first.');
  const dist = distanceInside(mask, width, height);
  let maxDist = 1;
  for (let i = 0; i < dist.length; i++) if (dist[i] !== 0xffff && dist[i] > maxDist) maxDist = dist[i];
  const aspect = bounds.w / bounds.h;
  const cols = Math.max(8, Math.min(grid, Math.round(grid * Math.min(1, aspect))));
  const rows = Math.max(8, grid);
  const cellW = bounds.w / cols, cellH = bounds.h / rows;
  const H = heightUnits, W = heightUnits * aspect;
  const halfDepth = Math.max(0.02, Math.min(W * 0.42, W * depthScale * sideRatio));
  const cx = bounds.minX + bounds.w / 2, cy = bounds.minY + bounds.h / 2;

  const inside = (px, py) => {
    const x = Math.round(px), y = Math.round(py);
    return x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
  };
  // Sample each grid node; inside nodes get a world position, UV and a depth.
  const nodes = new Map();
  const rawDepth = new Map();
  const stride = cols + 1;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const px = bounds.minX + c * cellW, py = bounds.minY + r * cellH;
      if (!inside(px, py)) continue;
      const ix = Math.min(width - 1, Math.max(0, Math.round(px))), iy = Math.min(height - 1, Math.max(0, Math.round(py)));
      const d = dist[iy * width + ix];
      const key = r * stride + c;
      rawDepth.set(key, d === 0xffff ? maxDist : d);
      const u = (px - bounds.minX) / bounds.w;
      const v = 1 - (py - bounds.minY) / bounds.h;
      nodes.set(key, { x: (px - cx) / bounds.h * H, y: v * H, z: 0, u, v });
    }
  }
  // Soften the staircase steps of the distance transform so the relief reads as a smooth body.
  let depth = rawDepth;
  for (let pass = 0; pass < 3; pass++) {
    const next = new Map();
    for (const [key, d] of depth) {
      let sum = d, n = 1;
      const r = Math.floor(key / stride), c = key % stride;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nc < 0 || nr > rows || nc > cols) continue;
        const nd = depth.get(nr * stride + nc);
        if (nd !== undefined) { sum += nd; n++; }
      }
      next.set(key, sum / n);
    }
    depth = next;
  }
  for (const [key, node] of nodes) {
    const d = depth.get(key) || 0;
    node.z = halfDepth * Math.sqrt(Math.max(0, Math.min(1, d / maxDist)));
  }
  const centroids = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      if (!nodes.has(a) || !nodes.has(a + 1) || !nodes.has(a + cols + 1) || !nodes.has(a + cols + 2)) continue;
      const q = [nodes.get(a), nodes.get(a + 1), nodes.get(a + cols + 1), nodes.get(a + cols + 2)];
      const x = (q[0].x + q[1].x + q[2].x + q[3].x) / 4;
      const y = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
      centroids.push({ x, y });
    }
  }
  if (!centroids.length) throw new Error('The mask is too small to build a model. Paint a larger area.');
  const partFor = (x, y) => {
    const yf = y / H, xf = (x / W) + 0.5;
    if (yf > 0.79) return 'head';
    if (yf > 0.4 && yf <= 0.79) {
      if (xf < 0.27) return 'armL';
      if (xf > 0.73) return 'armR';
    }
    if (yf <= 0.42) return xf < 0.5 ? 'legL' : 'legR';
    return 'body';
  };
  const pivotFor = (part) => {
    switch (part) {
      case 'head': return [0, H * 0.79, 0];
      case 'armL': return [-W * 0.36, H * 0.76, 0];
      case 'armR': return [W * 0.36, H * 0.76, 0];
      case 'legL': return [-W * 0.22, H * 0.44, 0];
      case 'legR': return [W * 0.22, H * 0.44, 0];
      default: return [0, H * 0.42, 0];
    }
  };
  const parts = new Map();
  const pushTri = (part, a, b, c, q, back) => {
    let p = parts.get(part);
    if (!p) { p = { name: part, pivot: pivotFor(part), positions: [], uvs: [], indices: [] }; parts.set(part, p); }
    const base = p.positions.length / 3;
    for (const n of [a, b, c]) {
      p.positions.push(n.x, n.y, back ? -n.z : n.z);
      p.uvs.push(n.u, n.v);
    }
    if (back) p.indices.push(base, base + 2, base + 1); else p.indices.push(base, base + 1, base + 2);
  };
  let ti = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      if (!nodes.has(a) || !nodes.has(a + 1) || !nodes.has(a + cols + 1) || !nodes.has(a + cols + 2)) continue;
      const q = [nodes.get(a), nodes.get(a + 1), nodes.get(a + cols + 1), nodes.get(a + cols + 2)];
      const ce = centroids[ti++];
      const part = partFor(ce.x, ce.y);
      // front
      pushTri(part, q[0], q[1], q[2], q, false);
      pushTri(part, q[2], q[1], q[3], q, false);
      // back
      pushTri(part, q[0], q[1], q[2], q, true);
      pushTri(part, q[2], q[1], q[3], q, true);
    }
  }
  const order = ['body', 'head', 'armL', 'armR', 'legL', 'legR'];
  const outParts = order.filter((n) => parts.has(n)).map((n) => parts.get(n));
  return { parts: outParts, width: W, height: H, halfDepth, bounds, estimated: true };
}

// Lightweight side-view silhouette width: fraction of image width covered by non-background pixels.
export function sideSilhouetteRatio(image) {
  const { width, height, data } = image;
  const bg = backgroundClusters(data, width, height, 300, 4);
  let minX = width, maxX = -1;
  for (let y = Math.floor(height * 0.1); y < height * 0.9; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * 4;
      let d = Infinity;
      for (const c of bg) d = Math.min(d, dist2(data[i], data[i + 1], data[i + 2], c[0], c[1], c[2]));
      if (d > 30 * 30) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
    }
  }
  if (maxX <= minX) return 1;
  return Math.max(0.25, Math.min(1.25, (maxX - minX) / (height * 0.8)));
}
