import { SAVE_VERSION, type GameState } from '../game';
import type { ParkInfo } from '../../server/parks';
import { migrate } from '../save/migrate';

/** Start of a packed park; a plain one is JSON and starts with a brace. */
const PACKED = 'gzip:';

/** A park this short goes as it is when the page closes: packing needs time that the page may not have. A browser sends at most 64 KiB then. */
const PLAIN_BYTES = 60_000;

async function through(bytes: BlobPart, by: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());
}

export async function pack(text: string): Promise<string> {
  let binary = '';
  for (const b of await through(text, new CompressionStream('gzip'))) binary += String.fromCharCode(b);
  return PACKED + btoa(binary);
}

/** The park as JSON text again. */
export async function unpack(data: string): Promise<string> {
  if (!data.startsWith(PACKED)) return data;
  const bytes = Uint8Array.from(atob(data.slice(PACKED.length)), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(await through(bytes, new DecompressionStream('gzip')));
}

/** The park's data for an upload while the page closes: at once when it is short enough, else null. */
export const packAtOnce = (text: string): string | null => (new TextEncoder().encode(JSON.stringify(text)).length <= PLAIN_BYTES ? text : null);

/** Opens a park from the server. Throws like migrate. */
export const openPark = async (data: string): Promise<GameState> => migrate(JSON.parse(await unpack(data)));

export const infoOf = (state: GameState): Omit<ParkInfo, 'rev' | 'mark'> => ({ version: SAVE_VERSION, level: state.level, coins: state.coins, playedAt: state.playedAt });
