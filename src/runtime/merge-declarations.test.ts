/* eslint vitest/expect-expect: ["error", { "assertFunctionNames": ["expect", "expectTypeOf"] }] */

import { describe, expect, expectTypeOf, it } from 'vitest';
import { defineConfig } from '../config/define-config';
import { createXStyle } from './create-xstyle';

import type { XStyleDeclarationFor } from '../infer/declaration';

const config = defineConfig({
  theme: {
    breakpoints: { sm: '640px', md: '768px' },
    colors: { black: '#000' },
    space: { 8: '0.5rem', 16: '1rem' },
    radius: { small: '0.25rem' },
  },
  classNames: 'readable',
});

const { css, merge } = createXStyle(config);

describe('merge', () => {
  it('lets later declarations win and keeps the rest', () => {
    expect(
      merge({ display: 'flex', color: 'black' }, { display: 'block' }, { position: 'fixed' }),
    ).toEqual({ display: 'block', color: 'black', position: 'fixed' });
  });

  it('skips falsy declarations', () => {
    expect(merge(undefined, { display: 'flex' }, false, null)).toEqual({ display: 'flex' });
    expect(merge()).toEqual({});
  });

  it.each([
    [
      'padding',
      [
        'paddingInline',
        'paddingBlock',
        'paddingTop',
        'paddingRight',
        'paddingBottom',
        'paddingLeft',
      ],
    ],
    ['paddingInline', ['paddingLeft', 'paddingRight']],
    ['paddingBlock', ['paddingTop', 'paddingBottom']],
    [
      'margin',
      ['marginInline', 'marginBlock', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft'],
    ],
    ['marginInline', ['marginLeft', 'marginRight']],
    ['marginBlock', ['marginTop', 'marginBottom']],
    ['gap', ['rowGap', 'columnGap']],
    ['overflow', ['overflowX', 'overflowY']],
    ['flex', ['flexGrow', 'flexShrink', 'flexBasis']],
    ['border', ['borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderColor']],
  ])('removes exactly the longhands a later %s covers', (shorthand, covered) => {
    const everything = Object.fromEntries(
      [
        ...['margin', 'padding'].flatMap((name) =>
          ['', 'Inline', 'Block', 'Top', 'Right', 'Bottom', 'Left'].map((part) => name + part),
        ),
        ...['gap', 'rowGap', 'columnGap', 'overflow', 'overflowX', 'overflowY'],
        ...['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'flexDirection', 'flexWrap'],
        ...['border', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft'],
        ...['borderColor', 'borderRadius'],
      ].map((property) => [property, 'earlier']),
    );

    for (const value of ['later', false, null]) {
      const merged = merge(everything as never, { [shorthand]: value } as never);
      const removed = Object.keys(everything).filter((property) => !(property in merged));

      expect(removed.sort()).toEqual([...covered].sort());
      expect(merged).toHaveProperty(shorthand, value);
    }
  });

  it('keeps an earlier shorthand next to a later longhand', () => {
    expect(merge({ padding: '16' }, { paddingLeft: '8' })).toEqual({
      padding: '16',
      paddingLeft: '8',
    });
  });

  it('removes nothing inside one declaration, in either key order', () => {
    expect(merge({ paddingLeft: '16' }, { paddingLeft: '8', padding: '0' })).toEqual({
      paddingLeft: '8',
      padding: '0',
    });
  });

  it('merges breakpoint blocks by the same rules, each on its own', () => {
    expect(
      merge(
        { rowGap: '8', '@sm': { rowGap: '8' } as never, '@md': { display: 'flex', gap: '8' } },
        { '@md': { gap: '16', display: undefined } },
      ),
    ).toEqual({ rowGap: '8', '@sm': { rowGap: '8' }, '@md': { display: 'flex', gap: '16' } });

    expect(merge({ '@md': { rowGap: '8' } as never }, { gap: '16' })).toEqual({
      '@md': { rowGap: '8' },
      gap: '16',
    });

    expect(merge({ '@md': { rowGap: '8' } as never }, { '@md': { gap: '16' } })).toEqual({
      '@md': { gap: '16' },
    });
  });

  it('treats undefined as not set, also on a shorthand or a block', () => {
    expect(
      merge(
        { paddingLeft: '8', display: 'flex', '@md': { gap: '8' } },
        { padding: undefined, display: undefined, '@md': undefined },
      ),
    ).toEqual({ paddingLeft: '8', display: 'flex', '@md': { gap: '8' } });
  });

  it('keeps false and null, so they still apply in the next merge', () => {
    const passedOn = merge({ padding: '16', color: 'black' }, { padding: false, color: null });

    expect(passedOn).toEqual({ padding: false, color: null });
    expect(css(merge({ paddingLeft: '8', color: 'black', display: 'flex' }, passedOn))).toBe(
      'xs-display-flex',
    );
  });

  it('does not mutate its inputs', () => {
    const first = { paddingLeft: '8', '@md': { gap: '8' } } as const;
    const second = { padding: '0', '@md': { gap: '16' } } as const;

    merge(first, second, { '@md': { display: 'flex' } });

    expect(first).toEqual({ paddingLeft: '8', '@md': { gap: '8' } });
    expect(second).toEqual({ padding: '0', '@md': { gap: '16' } });
  });

  it('gives css([…]) the same rules', () => {
    expect(
      css([
        { paddingLeft: '8', display: 'flex' },
        false,
        { paddingInline: '16', display: undefined },
      ]),
    ).toBe('xs-display-flex xs-padding-inline-16');
  });

  it('is typed like css()', () => {
    expectTypeOf(merge({ display: 'flex' })).toEqualTypeOf<XStyleDeclarationFor<typeof config>>();

    // @ts-expect-error -- not a token
    merge({ padding: '12' });
    // @ts-expect-error -- not a style name
    merge({ nope: '1' });
    // @ts-expect-error -- `true` is not a declaration
    expect(() => merge(true)).not.toThrow();
  });
});
