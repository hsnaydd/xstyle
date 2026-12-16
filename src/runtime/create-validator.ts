import { resolveConfig } from '../config/resolve-config';
import { makeKey } from '../shared/class-name';

import type { XStyleUserConfig } from '../config/types';

// Development only. `createXStyle` calls this behind a `NODE_ENV` check, so
// bundlers drop this module, `resolveConfig` and the default preset it pulls in
// from production builds. Don't import it anywhere else in the runtime.

// The tsconfig loads no DOM globals; `console` exists in every runtime we target.
declare const console: { warn: (message: string) => void };

export interface Validator {
  /** Warns once and returns `false` when no CSS was generated for the key. */
  checkKey: (key: string) => boolean;
  /** Warns once and returns `false` when the theme has no such breakpoint. */
  checkBreakpoint: (breakpoint: string) => boolean;
}

interface KnownNames {
  keys: ReadonlySet<string>;
  breakpoints: ReadonlySet<string>;
}

function collectKnownNames(config: XStyleUserConfig): KnownNames {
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

/** The config is resolved on the first check, not when the validator is created. */
export function createValidator(config: XStyleUserConfig): Validator {
  let known: KnownNames | null = null;
  const warned = new Set<string>();

  function getKnown(): KnownNames {
    known ??= collectKnownNames(config);

    return known;
  }

  function warnOnce(subject: string, message: string): void {
    if (warned.has(subject)) {
      return;
    }
    warned.add(subject);
    console.warn(`[xstyle] ${message}`);
  }

  return {
    checkKey(key) {
      if (getKnown().keys.has(key)) {
        return true;
      }
      warnOnce(key, `Unknown style key "${key}" — no CSS was generated for it; skipping.`);

      return false;
    },

    checkBreakpoint(breakpoint) {
      if (getKnown().breakpoints.has(breakpoint)) {
        return true;
      }
      warnOnce(
        `@${breakpoint}`,
        `Unknown breakpoint block "@${breakpoint}" — not in theme.breakpoints; skipping.`,
      );

      return false;
    },
  };
}
