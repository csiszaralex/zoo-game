import { create } from 'zustand';
import { now, useGameStore } from '../store/gameStore';
import { animalPlace } from './animalPlaces';
import { between } from './random';
import { worldToTile } from './tiles';
import { pickLine, visitorLines, wantsAt, type Thought, type Watch } from './visitorInterest';

// The icons and the sentence over the visitors' heads. The visitors walk in the frame loop of Visitors, which moves the
// guests below in place; the store holds only what is over whose head now (VisitorBubbles draws it).

/** A visitor figure, as far as its bubbles are concerned. */
export interface Guest {
  x: number;
  z: number;
  /** Seconds left standing still. */
  wait: number;
  /** What it looks at while it stands, if anything, and that thing's centre (an animal is followed instead). */
  watch: (Watch & { x: number; z: number }) | null;
  /** Seconds left of the icon and of the sentence over its head. */
  thoughtS: number;
  talkS: number;
  /** What it said last, so a second click brings something else. */
  lastLine: string | null;
}

/** At most this many icons at once, each for this long. */
export const MAX_THOUGHTS = 4;
export const THOUGHT_S = 3;
/** The least time between two icons, and between two that miss something: a zoo without benches is not covered in them. */
export const THOUGHT_GAP_S = 1;
export const WANT_GAP_S = 8;
/** How long a sentence stays; the visitor stands still meanwhile. */
export const TALK_S = 5;

interface Chat {
  thoughts: readonly { id: number; guest: Guest; thought: Thought }[];
  speech: { id: number; guest: Guest; text: string } | null;
}

export const useVisitorChat = create<Chat>()(() => ({ thoughts: [], speech: null }));

let nextId = 1;
let sinceThought = Infinity;
let sinceWant = Infinity;

/** Lets the time between the icons pass (once a frame). */
export function passChatTime(dt: number): void {
  sinceThought += dt;
  sinceWant += dt;
}

/** Whether another icon may appear now: a heart, or one that misses something. */
export function mayThink(kind: 'heart' | 'want'): boolean {
  return useVisitorChat.getState().thoughts.length < MAX_THOUGHTS && sinceThought >= THOUGHT_GAP_S && (kind === 'heart' || sinceWant >= WANT_GAP_S);
}

/** Puts an icon over a visitor's head. */
export function think(guest: Guest, thought: Thought): void {
  if (guest.thoughtS > 0 || guest.talkS > 0) return;
  sinceThought = 0;
  if (thought !== 'heart') sinceWant = 0;
  guest.thoughtS = THOUGHT_S;
  useVisitorChat.setState((s) => ({ thoughts: [...s.thoughts, { id: nextId++, guest, thought }] }));
}

/** Puts an icon for something missing where a visitor stands, if anything is. */
export function thinkOfWant(guest: Guest): void {
  const { state } = useGameStore.getState();
  const tile = worldToTile(guest.x, guest.z, state.areas);
  const wants = tile ? wantsAt(state, tile) : [];
  const want = wants[Math.floor(Math.random() * wants.length)];
  if (want) think(guest, want);
}

/** Counts down a visitor's icon and sentence, and takes them away at the end (once a frame and visitor). */
export function passGuestTime(guest: Guest, dt: number): void {
  if (guest.thoughtS > 0) {
    guest.thoughtS -= dt;
    if (guest.thoughtS <= 0) dropThought(guest);
  }
  if (guest.talkS > 0) {
    guest.talkS -= dt;
    if (guest.talkS <= 0) dropSpeech(guest);
  }
}

function dropThought(guest: Guest): void {
  guest.thoughtS = 0;
  useVisitorChat.setState((s) => ({ thoughts: s.thoughts.filter((b) => b.guest !== guest) }));
}

function dropSpeech(guest: Guest): void {
  guest.talkS = 0;
  if (useVisitorChat.getState().speech?.guest === guest) useVisitorChat.setState({ speech: null });
}

/** Takes away whatever is over the head of a visitor that leaves or starts again at the entrance. */
export function hush(guest: Guest): void {
  if (guest.thoughtS > 0) dropThought(guest);
  if (guest.talkS > 0) dropSpeech(guest);
}

/** A clicked visitor stops and says something true about the zoo (visitorLines); only one speaks at a time. */
export function speak(guest: Guest): void {
  const { state } = useGameStore.getState();
  const { thoughts, speech } = useVisitorChat.getState();
  const thought = thoughts.find((b) => b.guest === guest)?.thought ?? null;
  const text = pickLine(visitorLines(state, now(), { tile: worldToTile(guest.x, guest.z, state.areas), watch: guest.watch, thought }), guest.lastLine);
  if (speech) dropSpeech(speech.guest);
  hush(guest);
  guest.lastLine = text;
  guest.talkS = TALK_S;
  guest.wait = Math.max(guest.wait, TALK_S);
  useVisitorChat.setState({ speech: { id: nextId++, guest, text } });
}

/** The heading from a visitor to what it looks at, or null when it looks at nothing (or its animal is gone). */
export function watchHeading(guest: Guest): number | null {
  const { watch } = guest;
  if (!watch) return null;
  const at = watch.animalId === null ? watch : animalPlace(watch.id, watch.animalId);
  return at && Math.atan2(at.x - guest.x, at.z - guest.z);
}

/** Seconds a visitor stands and looks at something. */
export const lookTime = (): number => between(3, 8);

let guests: readonly Guest[] = [];

/** The visitors drawn now, for the clicks on them (guestAt). */
export function setGuests(list: readonly Guest[]): void {
  guests = list;
}
export const guestsNow = (): readonly Guest[] => guests;
