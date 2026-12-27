// The page tools/models/portraits.ts opens in a browser: draws one animal model on a transparent background.
import {
  AmbientLight,
  Box3,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readsModelFiles } from '../../src/render/glbLoader';
import { TROPHY_GOLD, trophyGeometry } from '../../src/render/trophyGeometry';
import { loadVariantTexture } from '../../src/render/variants';

const SIZE = 1024;

const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(SIZE, SIZE);
const loader = new GLTFLoader();
readsModelFiles(loader);

/** PNG data URL of the model at `url` in the pose it was modelled in, wearing `texture` instead of its own colours when given. */
async function drawAnimal(url: string, texture: string | null): Promise<string> {
  const { scene: model } = await loader.loadAsync(url);
  const map = texture && (await loadVariantTexture(texture));
  model.traverse((o) => {
    if (map && o instanceof Mesh && o.material instanceof MeshStandardMaterial) o.material.map = map;
  });
  return draw(model);
}

/** PNG data URL of the golden statue made of the model at `url`, without its base. */
async function drawTrophy(url: string): Promise<string> {
  const { scene } = await loader.loadAsync(url);
  return draw(new Mesh(trophyGeometry(scene), TROPHY_GOLD));
}

/** PNG data URL of the prop at `url`, seen as on the map (START_POSITION's direction, src/render/view.ts). */
async function drawProp(url: string): Promise<string> {
  const { scene } = await loader.loadAsync(url);
  return draw(scene, new Vector3(1, 1, 1), 0.7);
}

/** `light`: the strength of the light; the props are paler than the animals and need less. `from`: the side it is seen from. The animals look along +z: the default shows them looking to the left and half toward the viewer, like the species portraits. */
function draw(model: Object3D, from = new Vector3(0.75, 0.35, 1), light = 1): string {
  model.updateMatrixWorld(true);

  const scene = new Scene();
  scene.add(model, new AmbientLight('#ffffff', 1.9 * light));
  const sun = new DirectionalLight('#ffffff', 2.4 * light);
  sun.position.set(1, 3, 3);
  scene.add(sun);

  const box = new Box3().setFromObject(model, true);
  const center = box.getCenter(new Vector3());
  const reach = box.getSize(new Vector3()).length() / 2;
  const camera = new OrthographicCamera(-reach, reach, reach, -reach, 0.01, 10 * reach);
  camera.position.copy(center).add(from.normalize().multiplyScalar(5 * reach));
  camera.lookAt(center);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}

declare global {
  interface Window {
    drawAnimal: typeof drawAnimal;
    drawTrophy: typeof drawTrophy;
    drawProp: typeof drawProp;
  }
}
window.drawAnimal = drawAnimal;
window.drawTrophy = drawTrophy;
window.drawProp = drawProp;
