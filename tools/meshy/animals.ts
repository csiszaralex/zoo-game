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
