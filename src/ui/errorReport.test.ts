import { describe, expect, it } from 'vitest';
import { errorReport } from './errorReport';

const about = { at: Date.UTC(2026, 11, 23, 18, 5), version: 'abc1234', browser: 'Test/1.0', gpu: 'Test GPU' };

describe('errorReport', () => {
  it('lists the version, the time, the browser and the graphics card, then the error with its stack', () => {
    const error = new TypeError('x is undefined');
    error.stack = 'TypeError: x is undefined\n    at draw (app.js:1:2)';
    expect(errorReport(error, about)).toBe(
      ['Version: abc1234', 'Time: 2026-12-23T18:05:00.000Z', 'Browser: Test/1.0', 'Graphics: Test GPU', '', 'TypeError: x is undefined', '    at draw (app.js:1:2)'].join('\n'),
    );
  });

  it('names the error even when the browser leaves it out of the stack, as Firefox and Safari do', () => {
    const error = new TypeError('x is undefined');
    error.stack = 'draw@app.js:1:2';
    expect(errorReport(error, about)).toMatch(/\n\nTypeError: x is undefined\ndraw@app\.js:1:2$/);
  });

  it('adds what caused the error, and takes a thrown value that is no Error', () => {
    const error = new Error('outer', { cause: 'disk full' });
    error.stack = 'Error: outer';
    expect(errorReport(error, about)).toMatch(/\n\nError: outer\nCaused by: disk full$/);
    expect(errorReport('plain text', about)).toMatch(/\n\nplain text$/);
    expect(errorReport(undefined, { ...about, gpu: null })).toMatch(/Graphics: none\n\nundefined$/);
  });
});
