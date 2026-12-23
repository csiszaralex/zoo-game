/** What an error report says beside the error itself; nothing that names the player or their zoo. */
export interface ReportFacts {
  at: number;
  /** The commit the build was made from (vite.config.ts). */
  version: string;
  browser: string;
  /** The graphics card, or null without WebGL (graphicsCard). */
  gpu: string | null;
}

/** An error as text: its name and message, its stack, then what caused it. */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const head = `${error.name}: ${error.message}`;
  // Chrome's stack starts with the name and message, the one of Firefox and Safari has only the calls.
  const stack = error.stack ?? '';
  const own = stack.startsWith(head) ? stack : `${head}\n${stack}`.trimEnd();
  return error.cause === undefined ? own : `${own}\nCaused by: ${describe(error.cause)}`;
}

/** The text the ErrorScreen shows and copies, in English for whoever fixes the game. */
export function errorReport(error: unknown, { at, version, browser, gpu }: ReportFacts): string {
  return [
    `Version: ${version}`,
    `Time: ${new Date(at).toISOString()}`,
    `Browser: ${browser}`,
    `Graphics: ${gpu ?? 'none'}`,
    '',
    describe(error),
  ].join('\n');
}
