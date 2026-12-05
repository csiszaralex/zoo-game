// Reads the animal list from docs/art/animal-models.md, the single place where the animals, the image
// prompt template and the pose per group are kept. Alex edits that document; the script follows it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface Animal {
  id: string;
  name: string;
  round: number;
  rig: 'quadruped' | 'biped';
  prompt: string;
}

const DOC = fileURLToPath(new URL('../../docs/art/animal-models.md', import.meta.url));

const RIG_BY_HEADING: Record<string, Animal['rig']> = { Quadruped: 'quadruped', Humanoid: 'biped' };

export function parseAnimals(doc: string): Animal[] {
  const template = /```\r?\n\s*(.+?)\r?\n\s*```/s.exec(doc)?.[1]?.trim();
  if (!template?.includes('{ALANY}') || !template.includes('{TARTÁS}')) {
    throw new Error('The first code block of the document must be the prompt template with {ALANY} and {TARTÁS}');
  }
  const animals: Animal[] = [];
  let rig: Animal['rig'] | null = null;
  let pose: string | null = null;
  for (const line of doc.split(/\r?\n/)) {
    const heading = /^## .*\(rig: (\w+)/.exec(line);
    if (heading) {
      rig = RIG_BY_HEADING[heading[1] ?? ''] ?? null;
      if (!rig) throw new Error(`Unknown rig type in heading: ${line}`);
      pose = null;
      continue;
    }
    const poseLine = /^`\{TARTÁS\}` = `([^`]+)`/.exec(line);
    if (poseLine) {
      pose = poseLine[1] ?? null;
      continue;
    }
    const row = /^\| (\d+) \| (\d+) \| ([^|]+?) \| `([a-z_]+)` \| ([^|]+?) \|/.exec(line);
    if (!row) continue;
    const [, , round, name, id, subject] = row;
    if (!rig || !pose || !round || !name || !id || !subject) throw new Error(`Animal row outside a rig section with a pose: ${line}`);
    animals.push({ id, name, round: Number(round), rig, prompt: template.replace('{ALANY}', subject).replace('{TARTÁS}', pose) });
  }
  return animals;
}

export function loadAnimals(): Animal[] {
  return parseAnimals(readFileSync(DOC, 'utf8'));
}

/** A colour variant or subspecies made by retexturing an existing model (docs/art/meshy-prompts-phase2.md). */
export interface Retexture {
  /** The animal id whose model is retextured. */
  base: string;
  /** The new texture's id, also its file name (`<id>.png`). */
  id: string;
  /** The Retexture style prompt (text_style_prompt, at most 800 characters). */
  prompt: string;
}

const PROMPTS_DOC = fileURLToPath(new URL('../../docs/art/meshy-prompts-phase2.md', import.meta.url));

/** Every `#### <base> → <id>` heading of the prompt document with the code block under it. */
export function parseRetextures(doc: string): Retexture[] {
  const result: Retexture[] = [];
  for (const m of doc.matchAll(/^#### ([a-z_]+) → ([a-z_]+)\r?\n```\r?\n(.+?)\r?\n```/gms)) {
    const [, base, id, prompt] = m;
    if (base && id && prompt) result.push({ base, id, prompt: prompt.trim() });
  }
  return result;
}

export function loadRetextures(): Retexture[] {
  return parseRetextures(readFileSync(PROMPTS_DOC, 'utf8'));
}
