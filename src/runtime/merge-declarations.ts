// This file must stay isomorphic — it ships to the browser.

type LooseDeclaration = Record<string, unknown>;

/** What `css()` and `merge()` accept in a list: falsy entries are skipped. */
export type DeclarationInput<D> = D | false | null | undefined;

const spacingLonghands = (name: string): Array<[string, readonly string[]]> => {
  const inline = [`${name}Left`, `${name}Right`];
  const block = [`${name}Top`, `${name}Bottom`];

  return [
    [name, [`${name}Inline`, `${name}Block`, ...inline, ...block]],
    [`${name}Inline`, inline],
    [`${name}Block`, block],
  ];
};

// The longhands each shorthand covers, by the property names of the default
// preset. `border` resets the color but not the radius, and `flex` leaves the
// direction and the wrapping alone — same as in CSS.
const LONGHANDS: ReadonlyMap<string, readonly string[]> = /* @__PURE__ */ new Map([
  .../* @__PURE__ */ spacingLonghands('margin'),
  .../* @__PURE__ */ spacingLonghands('padding'),
  ['gap', ['rowGap', 'columnGap']],
  ['overflow', ['overflowX', 'overflowY']],
  ['flex', ['flexGrow', 'flexShrink', 'flexBasis']],
  ['border', ['borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderColor']],
]);

function isBreakpointBlock(property: string, value: unknown): value is LooseDeclaration {
  return (
    property.startsWith('@') && typeof value === 'object' && value !== null && !Array.isArray(value)
  );
}

function mergeTwo(earlier: LooseDeclaration, later: LooseDeclaration): LooseDeclaration {
  const merged = { ...earlier };
  const entries = Object.entries(later).filter(([, value]) => value !== undefined);

  // Clear the covered longhands before writing anything, so only the earlier
  // declaration loses them: inside one declaration both are kept, and the rule
  // order in the CSS decides.
  for (const [property] of entries) {
    for (const longhand of LONGHANDS.get(property) ?? []) {
      delete merged[longhand];
    }
  }

  for (const [property, value] of entries) {
    const previous = merged[property];

    // A block is merged even without a previous one, so that it is copied and
    // loses its `undefined` values like everything else.
    merged[property] = isBreakpointBlock(property, value)
      ? mergeTwo(isBreakpointBlock(property, previous) ? previous : {}, value)
      : value;
  }

  return merged;
}

/**
 * Merges declarations, later ones win per property; a breakpoint block merges
 * by the same rules on its own. `undefined` means "not set" and keeps the
 * earlier value. `false` and `null` remove it and stay in the result, so they
 * still apply when the result is merged into another declaration.
 */
export function mergeDeclarations(
  declarations: ReadonlyArray<DeclarationInput<LooseDeclaration>>,
): LooseDeclaration {
  return declarations.reduce<LooseDeclaration>(
    (merged, declaration) => (declaration ? mergeTwo(merged, declaration) : merged),
    {},
  );
}
