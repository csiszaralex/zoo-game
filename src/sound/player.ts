import { assetUrl } from '../assetUrl';
import { AMBIENCE_LOOP, SOUND_FILES, fileOf, mostImportant, sameSoundGapMs, type Cue, type Effect } from './sounds';
import { gainOf, useSoundSettings } from './settings';

// Plays the sounds with Web Audio. Browsers allow no sound before the player's first click or key, so prepareSound loads
// everything ahead, and that click is already heard.

const url = (id: string) => assetUrl(`/sounds/${id}.mp3`);

interface Player {
  ctx: AudioContext;
  effects: GainNode;
  ambience: GainNode;
  buffers: Map<string, AudioBuffer>;
  ambienceAsked: boolean;
}

let player: Player | null = null;
/** When each effect last started (ms, performance.now). */
const lastAt = new Map<Effect, number>();

async function load(p: Player, id: string): Promise<AudioBuffer | null> {
  try {
    const response = await fetch(url(id));
    if (!response.ok) throw new Error(`${response.status}`);
    const buffer = await p.ctx.decodeAudioData(await response.arrayBuffer());
    p.buffers.set(id, buffer);
    return buffer;
  } catch (err) {
    // The game goes on without this sound.
    console.warn(`The sound ${id} did not load`, err);
    return null;
  }
}

/** Follows the settings and whether the page is visible: a muted game or a hidden page makes no sound at all. */
function apply(p: Player): void {
  const s = useSoundSettings.getState();
  p.effects.gain.setTargetAtTime(gainOf(s.effects), p.ctx.currentTime, 0.02);
  p.ambience.gain.setTargetAtTime(gainOf(s.ambience), p.ctx.currentTime, 0.3);
  if (s.muted || document.hidden) {
    void p.ctx.suspend();
    return;
  }
  // Refused until the browser counts a gesture; the next one tries again.
  p.ctx.resume().catch(() => {});
  if (s.ambience > 0 && !p.ambienceAsked) {
    p.ambienceAsked = true;
    void load(p, 'ambience').then((buffer) => {
      if (!buffer) return;
      const source = new AudioBufferSourceNode(p.ctx, { buffer, loop: true, loopStart: AMBIENCE_LOOP.start, loopEnd: AMBIENCE_LOOP.end });
      source.connect(p.ambience);
      source.start(0, AMBIENCE_LOOP.start);
    });
  }
}

/** Loads the sounds, unless they are; App calls it when the zoo is drawn, so they do not slow its models down. */
export function prepareSound(): void {
  if (player || typeof AudioContext === 'undefined') return;
  const ctx = new AudioContext();
  const gain = () => {
    const node = new GainNode(ctx, { gain: 0 });
    node.connect(ctx.destination);
    return node;
  };
  player = { ctx, effects: gain(), ambience: gain(), buffers: new Map(), ambienceAsked: false };
  for (const id of SOUND_FILES) void load(player, id);
  apply(player);
}

/** A click or a key: now the browser lets the sound start, if it did not yet. */
function onGesture(): void {
  if (!player) prepareSound();
  else if (player.ctx.state !== 'running') apply(player);
}

/** Starts `cue` now, unless its effect started just before (sameSoundGapMs), or sound is off or not loaded yet. */
function start(cue: Cue): void {
  const sound = fileOf(cue);
  const buffer = sound && player?.buffers.get(sound.file);
  if (!player || !buffer || useSoundSettings.getState().muted) return;
  const at = performance.now();
  if (at - (lastAt.get(cue.effect) ?? -Infinity) < sameSoundGapMs(cue.effect)) return;
  lastAt.set(cue.effect, at);
  const source = new AudioBufferSourceNode(player.ctx, { buffer, playbackRate: sound.rate });
  source.connect(player.effects);
  source.start();
}

let waiting: Cue[] = [];

/** Asks for a sound. Of all asked for in one go (a command and its rewards, the click on its button) one is played, mostImportant. */
export function playCue(cue: Cue): void {
  // Without a gesture yet the sound would come late, with the first click.
  if (!player || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
  if (waiting.length === 0) {
    // After the whole click was handled: it asks for its own sound first (startSound), its command for others.
    setTimeout(() => {
      const first = mostImportant(waiting);
      waiting = [];
      if (first) start(first);
    }, 0);
  }
  waiting.push(cue);
}

/** Wires the sound to the page: the first gesture, the clicks on buttons, the settings, hiding the page. Returns the undo. */
export function startSound(): () => void {
  const onClick = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest('button')) playCue({ effect: 'click' });
  };
  const update = () => {
    if (player) apply(player);
  };
  const unsubscribe = useSoundSettings.subscribe(update);
  // Capture: the camera controls and the bubbles on the map stop some of these events.
  window.addEventListener('pointerdown', onGesture, true);
  window.addEventListener('keydown', onGesture, true);
  // A touch counts as a gesture for the browser only when it ends.
  window.addEventListener('pointerup', onGesture, true);
  window.addEventListener('click', onClick, true);
  document.addEventListener('visibilitychange', update);
  return () => {
    unsubscribe();
    window.removeEventListener('pointerdown', onGesture, true);
    window.removeEventListener('keydown', onGesture, true);
    window.removeEventListener('pointerup', onGesture, true);
    window.removeEventListener('click', onClick, true);
    document.removeEventListener('visibilitychange', update);
  };
}
