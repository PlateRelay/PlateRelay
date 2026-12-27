/*
 * The slicer's pick image shows the plate from above with every part painted in one flat colour that
 * encodes its id. These turn it into outlines that can be drawn and clicked at any zoom, and hold the
 * arithmetic of zooming and dragging the plate.
 */

export interface PartIds {
  ids: Uint32Array;
  width: number;
  height: number;
}

export interface PartShape {
  /** SVG path in image pixels; fill it with the even-odd rule, holes are loops of their own. */
  path: string;
  /** Where the part's number goes, well inside it, and how far the edge is from there. */
  x: number;
  y: number;
  room: number;
}

const MAX_SIDE = 2048;
/** How far, in pixels, a simplified outline may stray from the traced one. */
const TOLERANCE = 0.5;

/** Reads the part id of every pixel: red + green × 256 + blue × 65536, transparent where the plate is empty. */
export async function loadPartIds(url: string, signal?: AbortSignal): Promise<PartIds> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`pick image answered ${response.status}`);
  /* The colours are numbers, so nothing may adjust them. */
  const image = await createImageBitmap(await response.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  try {
    const { width, height } = image;
    if (width > MAX_SIDE || height > MAX_SIDE) throw new Error("pick image is too large");
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("no 2d canvas");
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    const ids = new Uint32Array(width * height);
    for (let i = 0; i < ids.length; i++) {
      const at = i * 4;
      if (data[at + 3] === 255) ids[i] = data[at] + data[at + 1] * 256 + data[at + 2] * 65536;
    }
    return { ids, width, height };
  } finally {
    image.close();
  }
}

type Point = [x: number, y: number];

/** The outline and label spot of each of the wanted parts found in the image. */
export function partShapes({ ids, width, height }: PartIds, wanted: Iterable<number>): Map<number, PartShape> {
  const shapes = new Map<number, PartShape>();
  const edges = traceEdges({ ids, width, height }, new Set(wanted));
  const depth = depths({ ids, width, height });
  const spots = labelSpots({ ids, width, height }, depth);
  for (const [id, next] of edges) {
    const path = loops(next, width + 1)
      .map((loop) => `M${simplify(loop).map(([x, y]) => `${x} ${y}`).join("L")}Z`)
      .join("");
    const at = spots.get(id)!;
    shapes.set(id, { path, x: (at % width) + 0.5, y: Math.floor(at / width) + 0.5, room: depth[at] });
  }
  return shapes;
}

/** For each part, the pixel sides on its border as corner → corners reached from it, going clockwise. */
function traceEdges({ ids, width, height }: PartIds, wanted: Set<number>) {
  const edges = new Map<number, Map<number, number[]>>();
  const row = width + 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const id = ids[i];
      if (!id || !wanted.has(id)) continue;
      let next = edges.get(id);
      if (!next) edges.set(id, (next = new Map()));
      const corner = y * row + x;
      const add = (from: number, to: number) => {
        const list = next.get(from);
        if (list) list.push(to);
        else next.set(from, [to]);
      };
      if (y === 0 || ids[i - width] !== id) add(corner, corner + 1);
      if (x === width - 1 || ids[i + 1] !== id) add(corner + 1, corner + row + 1);
      if (y === height - 1 || ids[i + width] !== id) add(corner + row + 1, corner + row);
      if (x === 0 || ids[i - 1] !== id) add(corner + row, corner);
    }
  }
  return edges;
}

/** Joins the sides into closed loops of side midpoints, which turns staircases into slopes. */
function loops(next: Map<number, number[]>, row: number): Point[][] {
  const found: Point[][] = [];
  for (const start of next.keys()) {
    while (next.get(start)?.length) {
      const loop: Point[] = [];
      let from = start;
      do {
        const to = next.get(from)!.pop()!;
        loop.push([((from % row) + (to % row)) / 2, (Math.floor(from / row) + Math.floor(to / row)) / 2]);
        from = to;
      } while (from !== start);
      found.push(loop);
    }
  }
  return found;
}

/** Drops the points a straight line can stand in for (Ramer–Douglas–Peucker). */
function simplify(loop: Point[]): Point[] {
  const far = loop.reduce((best, p, i) => (distance(p, loop[0]) > distance(loop[best], loop[0]) ? i : best), 0);
  const points = [...loop, loop[0]];
  const keep = new Set([0, far]);
  const spans: Point[] = [
    [0, far],
    [far, points.length - 1],
  ];
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [a, b] = span;
    let worst = TOLERANCE;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const off = offLine(points[i], points[a], points[b]);
      if (off > worst) [worst, at] = [off, i];
    }
    if (at >= 0) {
      keep.add(at);
      spans.push([a, at], [at, b]);
    }
  }
  return loop.filter((_, i) => keep.has(i));
}

const distance = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);

function offLine(p: Point, a: Point, b: Point) {
  const length = distance(a, b);
  return length === 0 ? distance(p, a) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / length;
}

/** How far each pixel is from the edge of its part: a two-pass chamfer distance. */
function depths({ ids, width, height }: PartIds): Float32Array {
  const depth = new Float32Array(ids.length);
  const reach = (i: number, x: number, y: number, dx: number, dy: number) => {
    const nx = x + dx;
    const ny = y + dy;
    const inside = nx >= 0 && ny >= 0 && nx < width && ny < height && ids[ny * width + nx] === ids[i];
    return (inside ? depth[ny * width + nx] : 0) + (dx && dy ? Math.SQRT2 : 1);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (ids[i]) depth[i] = Math.min(reach(i, x, y, -1, 0), reach(i, x, y, 0, -1), reach(i, x, y, -1, -1), reach(i, x, y, 1, -1));
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      if (ids[i]) depth[i] = Math.min(depth[i], reach(i, x, y, 1, 0), reach(i, x, y, 0, 1), reach(i, x, y, 1, 1), reach(i, x, y, -1, 1));
    }
  }
  return depth;
}

/** For each part, the pixel nearest its middle among those about as deep inside it as any. */
function labelSpots({ ids, width }: PartIds, depth: Float32Array): Map<number, number> {
  const totals = new Map<number, { count: number; x: number; y: number; deepest: number }>();
  for (let i = 0; i < ids.length; i++) {
    if (!ids[i]) continue;
    let total = totals.get(ids[i]);
    if (!total) totals.set(ids[i], (total = { count: 0, x: 0, y: 0, deepest: 0 }));
    total.count++;
    total.x += i % width;
    total.y += Math.floor(i / width);
    total.deepest = Math.max(total.deepest, depth[i]);
  }
  const spots = new Map<number, number>();
  const nearest = new Map<number, number>();
  for (let i = 0; i < ids.length; i++) {
    const total = totals.get(ids[i]);
    if (!total || depth[i] < total.deepest * 0.9) continue;
    const off = Math.hypot((i % width) - total.x / total.count, Math.floor(i / width) - total.y / total.count);
    if (off < (nearest.get(ids[i]) ?? Infinity)) {
      nearest.set(ids[i], off);
      spots.set(ids[i], i);
    }
  }
  return spots;
}

/** What part of the plate is in view: the zoom, and the plate point at the view's top left. All lengths are shares of the plate's side. */
export interface PlateView {
  zoom: number;
  x: number;
  y: number;
}

export const WHOLE_PLATE: PlateView = { zoom: 1, x: 0, y: 0 };
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 10;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Zooms with the point at (x, y) of the view staying where it is. */
export function zoomAt(view: PlateView, zoom: number, x: number, y: number): PlateView {
  const to = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  return panBy({ zoom: to, x: view.x + x / view.zoom - x / to, y: view.y + y / view.zoom - y / to }, 0, 0);
}

/** Drags the plate by a share of the view, never past the plate's edges. */
export function panBy({ zoom, x, y }: PlateView, dx: number, dy: number): PlateView {
  const end = 1 - 1 / zoom;
  return { zoom, x: clamp(x - dx / zoom, 0, end), y: clamp(y - dy / zoom, 0, end) };
}
