import { resolve } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ENTRY_ID = 'virtual:browser-entry';

/**
 * Bundles a small app with Vite and runs it in a context that has no `process`,
 * like a browser. Library mode leaves `process.env.NODE_ENV` in the output, so
 * it stands in for code that no bundler has processed.
 */
async function runInBrowser(nodeEnv: string, { replaceEnv = true } = {}) {
  vi.stubEnv('NODE_ENV', nodeEnv);

  const library = resolve(import.meta.dirname, '../index.ts');
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      rollupOptions: { input: ENTRY_ID, output: { format: 'iife' } },
      ...(!replaceEnv && {
        lib: { entry: ENTRY_ID, formats: ['iife'], name: 'app', fileName: 'app' },
      }),
    },
    plugins: [
      {
        name: 'browser-entry',
        resolveId: (id) => (id === ENTRY_ID ? `\0${ENTRY_ID}` : undefined),
        load: (id) =>
          id === `\0${ENTRY_ID}`
            ? `import { createXStyle } from ${JSON.stringify(library)};
               const { css } = createXStyle({ classNames: 'readable' });
               globalThis.classes = css({
                 display: 'flex',
                 nope: '1',
                 '@nope': { display: 'flex' },
               });`
            : undefined,
      },
    ],
  });

  const [{ output }] = [result].flat() as Array<{ output: Array<{ code?: string }> }>;
  const code = output[0].code ?? '';
  const warn = vi.fn();
  const context = createContext({ console: { warn } });

  runInContext(code, context);

  return { code, warn, classes: (context as { classes?: string }).classes };
}

describe('createXStyle without a `process` global', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('warns and skips unknown keys and breakpoints in a development build', async () => {
    const { code, warn, classes } = await runInBrowser('development');

    expect(code).not.toContain('process.env');
    expect(classes).toBe('xs-display-flex');
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('nope-1'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('@nope'));
  });

  it('does not validate in a production build', async () => {
    const { code, warn, classes } = await runInBrowser('production');

    expect(code).not.toContain('process.env');
    expect(classes).toBe('xs-display-flex xs-nope-1 xs-display-flex@nope');
    expect(warn).not.toHaveBeenCalled();
  });

  it('leaves the validation and the default preset out of a production build', async () => {
    const { code } = await runInBrowser('production');

    expect(code).not.toContain('Unknown style key');
    expect(code).not.toContain('justify-content');
    // About 0.9 KB; with the validation code it was 3.9 KB.
    expect(gzipSync(code).length).toBeLessThan(1024);
  });

  it('works without validation when nothing replaces `process.env.NODE_ENV`', async () => {
    const { code, warn, classes } = await runInBrowser('development', { replaceEnv: false });

    expect(code).toContain('process.env.NODE_ENV');
    expect(classes).toBe('xs-display-flex xs-nope-1 xs-display-flex@nope');
    expect(warn).not.toHaveBeenCalled();
  });
});
