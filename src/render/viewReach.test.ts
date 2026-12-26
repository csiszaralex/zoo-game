import { OrthographicCamera, Plane, Ray, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { AREA_IDS, GRID_SIZE } from '../data';
import { CAMERA_ELEVATION, CAMERA_POSITION, MIN_ZOOM_SHARE, fitZoom, panBounds } from './view';
import { ASPECT_MAX, ASPECT_MIN, FOREST_HALF, VIEW_REACH, groundAt, seenFromSomeView, viewHalfSize } from './viewReach';

/** Canvas aspects from 4:3 to 21:9: the two ends, common screens and the one where fitZoom switches from width to height. */
const ASPECTS = [ASPECT_MIN, 1.4, 1.4976, 1.5, 16 / 10, 16 / 9, 2, ASPECT_MAX];
/** Pan targets over the whole land of a zoo with every area, its corners and edges included. */
const LAND = panBounds(AREA_IDS);
const PANS: [number, number][] = [];
for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) PANS.push([LAND.minX + (i / 8) * (LAND.maxX - LAND.minX), LAND.minZ + (j / 8) * (LAND.maxZ - LAND.minZ)]);

/** Ground points along the four screen edges of every fully zoomed-out view. */
function viewEdgePoints(): [number, number][] {
  const points: [number, number][] = [];
  for (const aspect of ASPECTS) {
    const [w, h] = viewHalfSize(aspect);
    for (const [tx, tz] of PANS) {
      for (let s = -1; s <= 1; s += 0.125) {
        points.push(groundAt(tx, tz, s * w, h), groundAt(tx, tz, s * w, -h), groundAt(tx, tz, w, s * h), groundAt(tx, tz, -w, s * h));
      }
    }
  }
  return points;
}

describe('the camera views the forest must fill', () => {
  it('measures the fully zoomed-out view from the starting zoom, which fits the grid with a margin', () => {
    const diag = GRID_SIZE * Math.SQRT2;
    for (const aspect of ASPECTS) {
      const [w, h] = viewHalfSize(aspect);
      expect(w / h).toBeCloseTo(aspect, 9);
      // At the starting zoom (MIN_ZOOM_SHARE times closer) the grid's diamond fits, and fills one of the two sides.
      const [fw, fh] = [w * MIN_ZOOM_SHARE, h * MIN_ZOOM_SHARE];
      expect(fw).toBeGreaterThan(diag / 2);
      expect(fh).toBeGreaterThan((diag * Math.sin(CAMERA_ELEVATION)) / 2);
      expect(Math.min(fw - (diag + 3) / 2, fh - (diag * Math.sin(CAMERA_ELEVATION) + 4) / 2)).toBeCloseTo(0, 9);
    }
  });

  it('maps the screen center to the pan target and the screen top to the far side of the grid', () => {
    expect(groundAt(3, -2, 0, 0)).toEqual([3, -2]);
    const [x, z] = groundAt(0, 0, 0, 1);
    expect(x).toBeLessThan(0);
    expect(z).toBeLessThan(0);
    // One unit up the screen is 1 / sin(elevation) along the ground.
    expect(Math.hypot(x, z)).toBeCloseTo(1 / Math.sin(CAMERA_ELEVATION), 9);
    // The screen's right axis runs level: one unit right is one unit along the ground.
    expect(Math.hypot(...groundAt(0, 0, 1, 0))).toBeCloseTo(1, 9);
  });

  it('knows every ground point any view sees, and how far out they reach (VIEW_REACH)', () => {
    let farthest = 0;
    for (const [x, z] of viewEdgePoints()) {
      // A rounding-sized margin: the farthest corners lie exactly on the seen region's edge.
      expect(seenFromSomeView(x, z, 1e-9), `${x}, ${z}`).toBe(true);
      farthest = Math.max(farthest, Math.abs(x), Math.abs(z));
    }
    expect(farthest).toBeLessThanOrEqual(VIEW_REACH + 1e-9);
    // The farthest corner of the widest view panned to a corner is seen: VIEW_REACH is reached, not just a bound.
    expect(farthest).toBeCloseTo(VIEW_REACH, 6);
    // And nothing beyond it is.
    expect(seenFromSomeView(VIEW_REACH + 0.01, 0)).toBe(false);
    expect(seenFromSomeView(0, -VIEW_REACH - 0.01)).toBe(false);
  });

  it('lays the forest ground under every view (FOREST_HALF), so no sky shows at any screen edge', () => {
    expect(VIEW_REACH).toBeGreaterThan(40);
    for (const [x, z] of viewEdgePoints()) {
      expect(Math.abs(x)).toBeLessThan(FOREST_HALF);
      expect(Math.abs(z)).toBeLessThan(FOREST_HALF);
    }
  });
});

describe('groundAt and viewHalfSize against a real three camera', () => {
  /** The ground point (y = 0) a screen corner (ndcX, ndcY of -1 or 1) of the camera sees. */
  function groundCorner(camera: OrthographicCamera, ndcX: number, ndcY: number): [number, number] {
    const near = new Vector3(ndcX, ndcY, -1).unproject(camera);
    const far = new Vector3(ndcX, ndcY, 1).unproject(camera);
    const hit = new Ray(near, far.sub(near).normalize()).intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3());
    expect(hit).not.toBeNull();
    return [hit!.x, hit!.z];
  }

  for (const aspect of [ASPECT_MIN, ASPECT_MAX]) {
    for (const [tx, tz] of [[0, 0], [3, -2]] as const) {
      it(`the corners of a ${aspect.toFixed(2)} canvas at the zoom-out limit, panned to (${tx}, ${tz}), land where groundAt puts them`, () => {
        const width = 1000 * aspect;
        const height = 1000;
        const zoom = fitZoom(width, height) * MIN_ZOOM_SHARE;
        // Like drei's OrthographicCamera: a frustum of the canvas size in pixels, scaled by the zoom.
        const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 200);
        camera.zoom = zoom;
        camera.position.set(CAMERA_POSITION[0] + tx, CAMERA_POSITION[1], CAMERA_POSITION[2] + tz);
        camera.lookAt(tx, 0, tz);
        camera.updateMatrixWorld();
        camera.updateProjectionMatrix();

        const [a, h] = viewHalfSize(aspect);
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          const [x, z] = groundCorner(camera, sx, sy);
          const [ex, ez] = groundAt(tx, tz, sx * a, sy * h);
          expect(x).toBeCloseTo(ex, 6);
          expect(z).toBeCloseTo(ez, 6);
        }
      });
    }
  }
});
