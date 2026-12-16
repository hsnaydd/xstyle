import { resolveConfig } from '../config/resolve-config';
import { makeClassName, makeKey } from '../shared/class-name';
import hyphenateStyleName from './hyphenate-style-name';
import { mergeDeclarations } from './merge-declarations';

import type { XStyleUserConfig } from '../config/types';
import type { XStyleDeclarationFor } from '../infer/declaration';
import type { DeclarationInput } from './merge-declarations';

// This file must stay isomorphic — it ships to the browser, and the tsconfig
// deliberately loads no DOM/Node globals. `process` may not exist at all
// (handled in `isDevelopment`); `console` exists in every runtime we target.
declare const process: { env: { NODE_ENV?: string } };
declare const console: { warn: (message: string) => void };

export interface XStyle<C extends XStyleUserConfig> {
  css: (
    arg: XStyleDeclarationFor<C> | ReadonlyArray<DeclarationInput<XStyleDeclarationFor<C>>>,
  ) => string;
  /**
   * Merges declarations by the same rules as `css([a, b])`, but returns a
   * declaration, so the result can be passed on to another component.
   */
  merge: (
    ...declarations: ReadonlyArray<DeclarationInput<XStyleDeclarationFor<C>>>
  ) => XStyleDeclarationFor<C>;
}

/**
 * Bundlers replace the exact text `process.env.NODE_ENV`, and browsers have no
 * `process`. A `typeof process` guard or `env?.` would therefore turn the checks
 * off in every browser build. Where nothing replaces it and `process` is
 * missing, the read throws and the checks stay off.
 */
function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
}

interface DevState {
  keys: ReadonlySet<string>;
  breakpoints: ReadonlySet<string>;
}

function buildDevState(config: XStyleUserConfig): DevState {
  const resolved = resolveConfig(config);
  const breakpoints = resolved.breakpoints.map(({ name }) => name);
  const keys = new Set<string>();

  for (const [styleName, { values, responsive }] of Object.entries(resolved.rules)) {
    const ruleBreakpoints = responsive === true ? breakpoints : (responsive ?? []);

    for (const value of values) {
      const token = Array.isArray(value) ? value[0] : String(value);

      keys.add(makeKey(styleName, token));
      for (const bp of ruleBreakpoints) {
        keys.add(makeKey(styleName, token, bp));
      }
    }
  }

  return { keys, breakpoints: new Set(breakpoints) };
}

/**
 * Builds the runtime for a config: `css()` assembles class names with the same
 * pure derivation codegen uses — no mapping, no CSS lookup. In dev
 * (`NODE_ENV !== 'production'`) the config is lazily resolved to validate keys:
 * an unknown key warns once and produces no class. In prod the derivation runs
 * unchecked — the type system already guards the inputs.
 */
export function createXStyle<const C extends XStyleUserConfig>(config: C): XStyle<C> {
  const naming = {
    classNames: config.classNames ?? 'hashed',
    prefix: config.prefix ?? 'xs-',
    hashSalt: config.hashSalt ?? '',
  } as const;

  const isDev = isDevelopment();
  let devState: DevState | null = null;
  const warned = new Set<string>();

  function warnOnce(subject: string, message: string): void {
    if (warned.has(subject)) {
      return;
    }
    warned.add(subject);
    console.warn(`[xstyle] ${message}`);
  }

  function lookupClass(property: string, value: unknown, breakpoint?: string): string | undefined {
    if (typeof value === 'undefined' || value === null || value === false) {
      return undefined;
    }

    const key = makeKey(hyphenateStyleName(property), String(value), breakpoint);

    if (isDev) {
      devState ??= buildDevState(config);
      if (!devState.keys.has(key)) {
        warnOnce(key, `Unknown style key "${key}" — no CSS was generated for it; skipping.`);
        return undefined;
      }
    }

    return makeClassName(naming, key);
  }

  function generateClasses(declaration: Record<string, unknown>): string {
    const classes: string[] = [];

    for (const [property, value] of Object.entries(declaration)) {
      if (typeof value === 'undefined' || value === null || value === false) {
        continue;
      }

      if (property.startsWith('@')) {
        // A breakpoint block must be a plain object; ignore malformed values
        // (e.g. a primitive or array sneaking past the types via `as any`).
        if (typeof value === 'object' && !Array.isArray(value)) {
          const breakpoint = property.slice(1);

          if (isDev) {
            devState ??= buildDevState(config);
            if (!devState.breakpoints.has(breakpoint)) {
              warnOnce(
                property,
                `Unknown breakpoint block "${property}" — not in theme.breakpoints; skipping.`,
              );
              continue;
            }
          }

          for (const [innerProperty, innerValue] of Object.entries(value)) {
            const className = lookupClass(innerProperty, innerValue, breakpoint);

            if (className) {
              classes.push(className);
            }
          }
        }

        continue;
      }

      const className = lookupClass(property, value);

      if (className) {
        classes.push(className);
      }
    }

    return classes.join(' ');
  }

  const css: XStyle<C>['css'] = (arg) =>
    generateClasses(Array.isArray(arg) ? mergeDeclarations(arg) : (arg as Record<string, unknown>));

  const merge: XStyle<C>['merge'] = (...declarations) =>
    mergeDeclarations(
      declarations as ReadonlyArray<DeclarationInput<Record<string, unknown>>>,
    ) as XStyleDeclarationFor<C>;

  return { css, merge };
}
