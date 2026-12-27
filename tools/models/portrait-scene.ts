// The page tools/models/portraits.ts opens in a browser: draws one animal model on a transparent background.
import {
  AmbientLight,
  AnimationClip,
  AnimationMixer,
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

/** PNG data URL of the prop at `url`, seen as on the map (START_POSITION's direction, src/render/view.ts) or, `level`, from the front. */
async function drawProp(url: string, level = false): Promise<string> {
  const { scene } = await loader.loadAsync(url);
  return draw(scene, level ? new Vector3(0.2, 0.12, 1) : new Vector3(1, 1, 1), 0.7);
}

/** PNG data URLs of `count` moments of the model's clip `clip`, evenly spaced, all in the same frame: seen from its side, walking to the right. */
async function drawSteps(url: string, clip: string, count: number): Promise<string[]> {
  const { scene, animations } = await loader.loadAsync(url);
  const found = AnimationClip.findByName(animations, clip);
  if (!found) throw new Error(`${url}: no clip ${clip}`);
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(found).play();
  const box = new Box3().setFromObject(scene, true);
  return Array.from({ length: count }, (_, i) => {
    mixer.setTime((found.duration * i) / count);
    return draw(scene, new Vector3(-1, 0.12, 0.2), 1, box);
  });
}

/** `light`: the strength of the light; the props are paler than the animals and need less. `from`: the side it is seen from. The animals look along +z: the default shows them looking to the left and half toward the viewer, like the species portraits. `frame`: what the picture is fitted to, the model itself by default. */
function draw(model: Object3D, from = new Vector3(0.75, 0.35, 1), light = 1, frame?: Box3): string {
  model.updateMatrixWorld(true);

  const scene = new Scene();
  scene.add(model, new AmbientLight('#ffffff', 1.9 * light));
  const sun = new DirectionalLight('#ffffff', 2.4 * light);
  sun.position.set(1, 3, 3);
  scene.add(sun);

  const box = frame ?? new Box3().setFromObject(model, true);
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
    drawSteps: typeof drawSteps;
  }
}
window.drawAnimal = drawAnimal;
window.drawTrophy = drawTrophy;
window.drawProp = drawProp;
window.drawSteps = drawSteps;
