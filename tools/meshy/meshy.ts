// CLI for generating animal models with the Meshy API (docs/art/animal-models.md describes the workflow).
//   pnpm meshy library [search]   list the quadruped and biped animation presets (costs no credits)
//   pnpm meshy plan <id>          print the prompt and settings for one animal, without calling the API
//   pnpm meshy image <id> <variant>  one image variant only (IMAGE_VARIANTS), to compare before paying for a model
//   pnpm meshy images quadruped   the BATCH_VARIANT image for every quadruped that has no image or model yet
//   pnpm meshy pick <id> <variant>   use that image variant as the image step of `run`
//   pnpm meshy run <id> [--model-only]  image -> 3D model -> rig -> animations, files into model-trial/<id>/
//   pnpm meshy retexture <new id>    retexture the base animal's unrigged model with the prompt of the `<base> → <new id>`
//                                    row of docs/art/meshy-prompts-phase2.md (original UV kept, so the texture fits the
//                                    game's rigged model); saves only model-trial/<base>/<new id>.png
//   pnpm meshy reanimate <id> <set>  rig the animal's model again and animate it with a clip set (CLIP_SETS)
//   pnpm meshy balance            print the account's credit balance (costs no credits)
//
// The API key is read from tools/meshy/.env (MESHY_API_KEY=...), which is gitignored. It is never printed.
// Every finished step is saved in model-trial/<id>/state.json, so `run` resumes after a failure instead of
// paying for the finished steps again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import type { ClipSetName } from '../../src/render/models';
import { loadAnimals, loadRetextures, type Animal } from './animals';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ENV_FILE = join(ROOT, 'tools/meshy/.env');
const OUT_DIR = join(ROOT, 'model-trial');
const API = 'https://api.meshy.ai/openapi/v1';
const POLL_MS = 5000;
const TASK_TIMEOUT_MS = 20 * 60 * 1000;

/** Settings shared by every animal; the prices are on docs.meshy.ai/en/api/pricing. */
const SETTINGS = {
  // Chosen on 2026-12-03 from the giraffe image variants: closest to the hand-made lion's colors and faces.
  imageModel: 'gpt-image-2',
  modelAi: 'meshy-6-lite',
  targetPolycount: 3000,
} as const;

/** Render of the hand-made lion (model-trial/lion-manual), the style every animal image should follow. */
const STYLE_REF = join(ROOT, 'tools/meshy/style-ref.png');

/**
 * Image variants for `image`: text-only prompts, or the style reference plus the prompt. Each saves
 * model-trial/<id>/image-<variant>.png; `pick` then makes one of them the input of `run`.
 */
const IMAGE_VARIANTS: Record<string, { endpoint: '/text-to-image' | '/image-to-image'; model: string; removeBackground?: boolean }> = {
  'text-nb2': { endpoint: '/text-to-image', model: 'nano-banana-2' },
  'text-gpt': { endpoint: '/text-to-image', model: 'gpt-image-2' },
  // Background removal cut most of the crocodile's tail away (2026-12-03); Image to 3D takes a white background.
  'text-gpt-white': { endpoint: '/text-to-image', model: 'gpt-image-2', removeBackground: false },
  'ref-nb2': { endpoint: '/image-to-image', model: 'nano-banana-2' },
  'ref-pro': { endpoint: '/image-to-image', model: 'nano-banana-pro' },
};

function styleRefPrompt(animal: Animal): string {
  return `Use the reference image only as a style guide: the same low poly faceted look, color saturation, lighting, cute proportions and eye style. Do not draw a lion unless asked. Draw: ${animal.prompt}`;
}

/**
 * Animation presets per rig type; the clips land in the GLB in walk, idle, eat order. Filled from
 * `pnpm meshy library`; while a rig type is null, `run` skips the animation step for it.
 */
const ACTIONS: Record<Animal['rig'], { walk: number; idle: number; eat: number } | null> = {
  // Dog-Walk, Dog-Idle02 (dog_squat), Dog-Eat: the clips Alex picked for the hand-made lion on 2026-12-02.
  quadruped: { walk: 1107, idle: 1099, eat: 1096 },
  biped: null,
};

type Status = 'PENDING' | 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';
interface Task {
  id: string;
  status: Status;
  progress: number;
  task_error: { message?: string } | null;
  consumed_credits?: number;
  [key: string]: unknown;
}

interface StepState {
  taskId: string;
  credits: number;
  /** The image file of an image step, in model-trial/<id>/ (the next step uploads it). */
  file?: string;
}

/**
 * A local file as a data URI. Meshy deletes a task's files after its `expires_at` (a few days), and an
 * `input_task_id` then returns 404 (2026-12-09: every task of the earlier rounds), so the next step
 * uploads the saved file instead of naming the task.
 */
function dataUri(file: string, mime: string): string {
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`;
}

const GLB_MIME = 'application/octet-stream';
interface RunState {
  image?: StepState;
  model?: StepState;
  rig?: StepState;
  animation?: StepState;
}

function apiKey(): string {
  if (!existsSync(ENV_FILE)) throw new Error(`Missing ${ENV_FILE} (one line: MESHY_API_KEY=...)`);
  process.loadEnvFile(ENV_FILE);
  const key = process.env.MESHY_API_KEY;
  if (!key) throw new Error(`MESHY_API_KEY is not set in ${ENV_FILE}`);
  return key;
}

async function api<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const headers = { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' };
  const res = await fetch(`${API}${path}`, method === 'GET' ? { headers } : { method, headers, body: JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: HTTP ${res.status} ${text}`);
  return JSON.parse(text) as T;
}

async function createTask(path: string, body: unknown): Promise<string> {
  const { result } = await api<{ result: string }>('POST', path, body);
  return result;
}

async function waitTask(path: string, id: string, label: string): Promise<Task> {
  const start = Date.now();
  for (;;) {
    const task = await api<Task>('GET', `${path}/${id}`);
    if (task.status === 'SUCCEEDED') {
      console.log(`  ${label}: done, ${task.consumed_credits ?? '?'} credits`);
      return task;
    }
    if (task.status === 'FAILED' || task.status === 'CANCELED') {
      throw new Error(`${label} ${task.status}: ${task.task_error?.message ?? 'no message'} (task ${id})`);
    }
    if (Date.now() - start > TASK_TIMEOUT_MS) throw new Error(`${label} still ${task.status} after 20 min (task ${id})`);
    process.stdout.write(`  ${label}: ${task.status} ${task.progress}%\r`);
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

async function download(url: string, file: string): Promise<void> {
  if (!url) throw new Error(`No download URL for ${file}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download ${file}: HTTP ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log(`  saved ${file}`);
}

function findAnimal(id: string | undefined): Animal {
  const animals = loadAnimals();
  const animal = animals.find((a) => a.id === id);
  if (!animal) throw new Error(`Unknown animal id "${id}". Known: ${animals.map((a) => a.id).join(', ')}`);
  return animal;
}

/** Runs one step unless state.json already has it, then saves the state. */
async function step(
  state: RunState,
  name: keyof RunState,
  stateFile: string,
  run: () => Promise<Task>,
): Promise<string> {
  const done = state[name];
  if (done) {
    console.log(`  ${name}: already done (task ${done.taskId})`);
    return done.taskId;
  }
  const task = await run();
  state[name] = { taskId: task.id, credits: task.consumed_credits ?? 0 };
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
  return task.id;
}

/** `modelOnly` stops after the model: the rig and animations are then made in the Meshy web app, where they cost no credits. */
async function runAnimal(animal: Animal, modelOnly = false): Promise<void> {
  const { dir, stateFile } = animalDir(animal);
  const state = readJson<RunState>(stateFile, {});
  console.log(`${animal.id} (${animal.rig})`);

  await step(state, 'image', stateFile, async () => {
    const id = await createTask('/text-to-image', {
      ai_model: SETTINGS.imageModel,
      prompt: animal.prompt,
      aspect_ratio: '1:1',
      remove_background: true,
    });
    const task = await waitTask('/text-to-image', id, 'image');
    await download((task.image_urls as string[])[0] ?? '', join(dir, 'image.png'));
    return task;
  });
  state.image!.file ??= 'image.png';

  await step(state, 'model', stateFile, async () => {
    const id = await createTask('/image-to-3d', {
      image_url: dataUri(join(dir, state.image!.file!), 'image/png'),
      ai_model: SETTINGS.modelAi,
      should_remesh: true,
      topology: 'triangle',
      target_polycount: SETTINGS.targetPolycount,
      should_texture: true,
      enable_pbr: false,
      target_formats: ['glb'],
    });
    const task = await waitTask('/image-to-3d', id, 'model');
    await download((task.model_urls as { glb?: string }).glb ?? '', join(dir, 'model.glb'));
    return task;
  });

  if (modelOnly) {
    console.log(`  model only: rig and animate model-trial/${animal.id}/model.glb in the Meshy web app`);
    return;
  }

  const rigId = await step(state, 'rig', stateFile, async () => {
    const id = await createTask('/rigging', { model_url: dataUri(join(dir, 'model.glb'), GLB_MIME), animation_type: animal.rig });
    const task = await waitTask('/rigging', id, 'rig');
    const result = task.result as { rigged_character_glb_url: string; basic_animations: { walking_glb_url: string } | null };
    await download(result.rigged_character_glb_url, join(dir, 'rigged.glb'));
    if (result.basic_animations?.walking_glb_url) await download(result.basic_animations.walking_glb_url, join(dir, 'basic-walk.glb'));
    return task;
  });

  const actions = ACTIONS[animal.rig];
  if (!actions) {
    console.log(`  animation: skipped, ACTIONS.${animal.rig} is not filled in yet (pnpm meshy library)`);
  } else {
    await step(state, 'animation', stateFile, async () => {
      const id = await createTask('/animations', { rig_task_id: rigId, action_ids: [actions.walk, actions.idle, actions.eat] });
      const task = await waitTask('/animations', id, 'animation');
      await download((task.result as { animation_glb_url: string }).animation_glb_url, join(dir, `${animal.id}.glb`));
      return task;
    });
  }

  const total = Object.values(state).reduce((sum, s: StepState) => sum + s.credits, 0);
  console.log(`  total: ${total} credits, files in ${dir}`);
}

type Candidates = Record<string, StepState>;

function animalDir(animal: Animal): { dir: string; stateFile: string; candidatesFile: string } {
  const dir = join(OUT_DIR, animal.id);
  mkdirSync(dir, { recursive: true });
  return { dir, stateFile: join(dir, 'state.json'), candidatesFile: join(dir, 'candidates.json') };
}

function readJson<T>(file: string, fallback: T): T {
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as T) : fallback;
}

/** Generates one image variant for an animal, without touching the run state. */
async function imageVariant(animal: Animal, variant: string | undefined): Promise<void> {
  const spec = variant ? IMAGE_VARIANTS[variant] : undefined;
  if (!variant || !spec) throw new Error(`Variant must be one of: ${Object.keys(IMAGE_VARIANTS).join(', ')}`);
  const { dir, candidatesFile } = animalDir(animal);
  const body =
    spec.endpoint === '/text-to-image'
      ? { ai_model: spec.model, prompt: animal.prompt, aspect_ratio: '1:1', remove_background: spec.removeBackground ?? true }
      : {
          ai_model: spec.model,
          prompt: styleRefPrompt(animal),
          reference_image_urls: [`data:image/png;base64,${readFileSync(STYLE_REF).toString('base64')}`],
          aspect_ratio: '1:1',
          remove_background: true,
        };
  const task = await waitTask(spec.endpoint, await createTask(spec.endpoint, body), `image ${variant}`);
  await download((task.image_urls as string[])[0] ?? '', join(dir, `image-${variant}.png`));
  const candidates = readJson<Candidates>(candidatesFile, {});
  candidates[variant] = { taskId: task.id, credits: task.consumed_credits ?? 0, file: `image-${variant}.png` };
  writeFileSync(candidatesFile, JSON.stringify(candidates, null, 2));
}

/** Makes an image variant the input of `run` (the image step then counts as done). */
function pick(animal: Animal, variant: string | undefined): void {
  const { stateFile, candidatesFile } = animalDir(animal);
  const chosen = variant ? readJson<Candidates>(candidatesFile, {})[variant] : undefined;
  if (!chosen) throw new Error(`No generated image variant "${variant}" for ${animal.id} (see ${candidatesFile})`);
  const state = readJson<RunState>(stateFile, {});
  if (state.model) throw new Error(`${animal.id} already has a model; delete ${stateFile} to start over`);
  state.image = { ...chosen, file: `image-${variant}.png` };
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
  console.log(`${animal.id}: run will use image-${variant}`);
}

/** The variant `images` generates for every animal; chosen on 2026-12-03 (see IMAGE_VARIANTS). */
const BATCH_VARIANT = 'text-gpt-white';

/**
 * Generates the BATCH_VARIANT image for every animal of a rig type that has neither that image nor a
 * finished model yet. A failure is reported and the batch goes on with the next animal.
 */
async function imageBatch(rig: string | undefined): Promise<void> {
  if (rig !== 'quadruped' && rig !== 'biped') throw new Error('Usage: images quadruped|biped');
  const failed: string[] = [];
  for (const animal of loadAnimals().filter((a) => a.rig === rig)) {
    const { stateFile, candidatesFile } = animalDir(animal);
    if (readJson<RunState>(stateFile, {}).model || readJson<Candidates>(candidatesFile, {})[BATCH_VARIANT]) continue;
    console.log(animal.id);
    try {
      await imageVariant(animal, BATCH_VARIANT);
    } catch (e) {
      console.log(`  FAILED: ${(e as Error).message}`);
      failed.push(animal.id);
    }
  }
  console.log(failed.length ? `Failed: ${failed.join(', ')}` : 'All images done');
}

async function library(search: string | undefined): Promise<void> {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const list = await api<unknown>('GET', `/animations/library${query}`);
  const items = Array.isArray(list) ? list : ((list as { result?: unknown[] }).result ?? []);
  for (const item of items as Record<string, unknown>[]) {
    console.log([item.action_id, item.rig_type, item.category, item.sub_category, item.name].join('\t'));
  }
  console.log(`${items.length} presets`);
}

/** Retexture settings (docs/art/animal-models.md "Átszínezés"): Meshy 6, 2K, no PBR, the original UV kept. */
const RETEXTURE = { ai_model: 'meshy-6', texture_resolution: '2k', enable_pbr: false, enable_original_uv: true } as const;

/**
 * Retextures the base animal's Image to 3D model (model-trial/<base>/model.glb, uploaded) and saves the base colour texture as
 * model-trial/<base>/<id>.png. The task id goes into model-trial/<base>/retexture.json as soon as the task is created,
 * so a rerun after a timeout or a failed download waits for (and downloads from) the same task instead of paying again;
 * a finished one is skipped.
 */
async function retexture(id: string | undefined): Promise<void> {
  const row = loadRetextures().find((r) => r.id === id);
  if (!row) throw new Error(`No "<base> → ${id}" prompt in docs/art/meshy-prompts-phase2.md`);
  const dir = join(OUT_DIR, row.base);
  const modelFile = join(dir, 'model.glb');
  if (!existsSync(modelFile)) throw new Error(`model-trial/${row.base}/model.glb is missing, nothing to retexture`);
  const doneFile = join(dir, 'retexture.json');
  const tasks = readJson<Record<string, StepState & { done?: boolean }>>(doneFile, {});
  const save = () => writeFileSync(doneFile, JSON.stringify(tasks, null, 2));
  const known = tasks[row.id];
  // An entry without `done` comes from before this flag and was written only after its download.
  if (known && known.done !== false) {
    console.log(`${row.id}: already done (task ${known.taskId})`);
    return;
  }
  let taskId = known?.taskId;
  if (taskId) console.log(`${row.id}: resuming task ${taskId}, no new charge`);
  else {
    console.log(`${row.id}: retexture of model-trial/${row.base}/model.glb`);
    taskId = await createTask('/retexture', { model_url: dataUri(modelFile, GLB_MIME), text_style_prompt: row.prompt, ...RETEXTURE });
    tasks[row.id] = { taskId, credits: 0, done: false };
    save();
  }
  const task = await waitTask('/retexture', taskId, 'retexture');
  const textures = task.texture_urls as { base_color?: string }[] | undefined;
  await download(textures?.[0]?.base_color ?? '', join(dir, `${row.id}.png`));
  tasks[row.id] = { taskId, credits: task.consumed_credits ?? 0, done: true };
  save();
}

/** The account's credit balance (GET /balance, free). */
async function balance(): Promise<number> {
  return (await api<{ balance: number }>('GET', '/balance')).balance;
}

/**
 * Clip sets for `reanimate`, in walk, idle, eat order (action ids from `pnpm meshy library`), so a species moves like
 * its kind instead of every quadruped using the dog clips (ACTIONS.quadruped). Every clip here is a quadruped preset
 * (rig type quadruped in the library), so a set may mix families; how each set looks is checked by eye on a first
 * animal before the others.
 */
/** Keyed by the game's set names (ClipSetName, src/render/models.ts); `dog` is the original animation, not a re-rig, and `bird` was made in the web app. */
const CLIP_SETS: Record<Exclude<ClipSetName, 'dog' | 'bird'>, { walk: number; idle: number; eat: number }> = {
  // Leopard-Walk01, Leopard-Idle01, Dog-Eat
  cat: { walk: 1204, idle: 1182, eat: 1096 },
  // Horse-Walk, Horse-Idle01, Fawn-Sniff with Head Down
  horse: { walk: 1174, idle: 1155, eat: 1110 },
  // Deer-Walk, Deer-Idle01, Fawn-Sniff with Head Down
  deer: { walk: 1094, idle: 1091, eat: 1110 },
  // Cow-Walk, Cow-Idle01, Fawn-Sniff with Head Down
  cattle: { walk: 1063, idle: 1066, eat: 1110 },
  // Wolf-Walk01, Wolf-Idle01, Dog-Eat
  wolf: { walk: 1259, idle: 1251, eat: 1096 },
};

/**
 * Rigs the animal's unrigged model (model-trial/<id>/model.glb, uploaded) again and animates it with a clip set
 * (CLIP_SETS): the old rig tasks have expired, and animations need a live one. Saves
 * model-trial/<id>/<id>-<set>.glb; each finished step goes into model-trial/<id>/reanimate-<set>.json, so a rerun
 * resumes instead of paying again. Prints the balance before and after.
 */
async function reanimate(id: string | undefined, set: string | undefined): Promise<void> {
  const clips = set && set in CLIP_SETS ? CLIP_SETS[set as keyof typeof CLIP_SETS] : undefined;
  if (!id || !clips) throw new Error(`Usage: reanimate <id> <${Object.keys(CLIP_SETS).join('|')}>`);
  const dir = join(OUT_DIR, id);
  const modelFile = join(dir, 'model.glb');
  if (!existsSync(modelFile)) throw new Error(`model-trial/${id}/model.glb is missing, nothing to rig`);
  const stateFile = join(dir, `reanimate-${set}.json`);
  const state = readJson<RunState>(stateFile, {});
  console.log(`${id} (${set}), balance ${await balance()}`);
  const rigId = await step(state, 'rig', stateFile, async () => {
    const task = await waitTask('/rigging', await createTask('/rigging', { model_url: dataUri(modelFile, GLB_MIME), animation_type: 'quadruped' }), 'rig');
    await download((task.result as { rigged_character_glb_url: string }).rigged_character_glb_url, join(dir, `rigged-${set}.glb`));
    return task;
  });
  await step(state, 'animation', stateFile, async () => {
    const task = await waitTask('/animations', await createTask('/animations', { rig_task_id: rigId, action_ids: [clips.walk, clips.idle, clips.eat] }), 'animation');
    await download((task.result as { animation_glb_url: string }).animation_glb_url, join(dir, `${id}-${set}.glb`));
    return task;
  });
  console.log(`  saved model-trial/${id}/${id}-${set}.glb, balance ${await balance()}`);
}

const [command, arg, arg2] = process.argv.slice(2);
switch (command) {
  case 'library':
    await library(arg);
    break;
  case 'plan': {
    const animal = findAnimal(arg);
    console.log({ ...animal, settings: SETTINGS, actions: ACTIONS[animal.rig] });
    break;
  }
  case 'image':
    await imageVariant(findAnimal(arg), arg2);
    break;
  case 'images':
    await imageBatch(arg);
    break;
  case 'pick':
    pick(findAnimal(arg), arg2);
    break;
  case 'run':
    await runAnimal(findAnimal(arg), arg2 === '--model-only');
    break;
  case 'retexture':
    await retexture(arg);
    break;
  case 'reanimate':
    await reanimate(arg, arg2);
    break;
  case 'balance':
    console.log(`balance: ${await balance()} credits`);
    break;
  case undefined:
  default:
    console.log('Usage: pnpm meshy library [search] | plan <id> | image <id> <variant> | images <rig> | pick <id> <variant> | run <id> [--model-only] | retexture <new id> | reanimate <id> <clip set> | balance');
    process.exitCode = 1;
}
