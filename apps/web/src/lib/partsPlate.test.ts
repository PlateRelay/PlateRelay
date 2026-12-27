import { describe, expect, it } from "vitest";
import { type PartIds, panBy, partShapes, WHOLE_PLATE, zoomAt } from "./partsPlate";

/* One character per pixel: a digit is a part's id, a dot is empty plate. */
function plate(...rows: string[]): PartIds {
  const ids = Uint32Array.from(rows.join(""), (c) => Number(c) || 0);
  return { ids, width: rows[0].length, height: rows.length };
}

const loopsIn = (path: string) => path.split("Z").length - 1;

describe("partShapes", () => {
  it("outlines only the wanted parts that are on the plate", () => {
    const shapes = partShapes(plate("111.22", "111.22", "111..."), [1, 7]);
    expect([...shapes.keys()]).toEqual([1]);
    expect(loopsIn(shapes.get(1)!.path)).toBe(1);
  });

  it("gives a hole its own loop and puts the number on the part, not in the hole", () => {
    const ring = plate("1111111", "1111111", "11...11", "11...11", "11...11", "1111111", "1111111");
    const shape = partShapes(ring, [1]).get(1)!;
    expect(loopsIn(shape.path)).toBe(2);
    expect(ring.ids[Math.floor(shape.y) * ring.width + Math.floor(shape.x)]).toBe(1);
  });

  it("puts the number in the middle of a long part", () => {
    const shape = partShapes(plate(...Array<string>(4).fill("1".repeat(21))), [1]).get(1)!;
    expect(shape.x).toBeCloseTo(10.5, 0);
  });

  it("closes the loops of pieces that touch at a corner or the image's edge", () => {
    const shape = partShapes(plate("11..", "11..", "..11", "..11"), [1]).get(1)!;
    expect(shape.path).not.toContain("NaN");
    expect(loopsIn(shape.path)).toBeGreaterThanOrEqual(1);
  });

  it("keeps a straight side as one line", () => {
    const shape = partShapes(plate(...Array<string>(40).fill("1".repeat(40))), [1]).get(1)!;
    expect(shape.path.split("L").length).toBeLessThanOrEqual(8);
    expect(shape.room).toBeCloseTo(20, 0);
  });
});

describe("plate view", () => {
  it("keeps the point under the pointer still while zooming", () => {
    const view = zoomAt(zoomAt(WHOLE_PLATE, 2, 0.5, 0.5), 4, 0.25, 0.75);
    expect(view.x + 0.25 / view.zoom).toBeCloseTo(0.375);
    expect(view.y + 0.75 / view.zoom).toBeCloseTo(0.625);
  });

  it("stays between 100% and 1000% and inside the plate", () => {
    expect(zoomAt(WHOLE_PLATE, 0.2, 0.5, 0.5)).toEqual(WHOLE_PLATE);
    expect(zoomAt(WHOLE_PLATE, 50, 0, 0).zoom).toBe(10);
    expect(panBy(zoomAt(WHOLE_PLATE, 2, 0.5, 0.5), 9, -9)).toEqual({ zoom: 2, x: 0, y: 0.5 });
  });
});
