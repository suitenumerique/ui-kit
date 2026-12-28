# Migration from UI Kit and Cunningham

The former packages are replaced by:

- `@gouvfr-lasuite/ui-kit` → `@gouvfr-lasuite/ui-components`
- `@gouvfr-lasuite/cunningham-react` → `@gouvfr-lasuite/ui-components`
- `@gouvfr-lasuite/cunningham-tokens` → `@gouvfr-lasuite/ui-tokens`

No compatibility packages are published under the old names. Existing npm
versions remain installable.

## Automated migration

The codemod is a one-off CLI distributed through npm. Running it with npx
downloads the exact version to the npm cache after confirmation; it does not
add a dependency to the target project's `package.json`, lockfile or
`node_modules`.

Preview changes first:

```bash
npx @gouvfr-lasuite/ui-codemod@1.0.0 migrate . --source all
```

Apply them after reviewing the report:

```bash
npx @gouvfr-lasuite/ui-codemod@1.0.0 migrate . --source all --write
```

Use the read-only check mode to fail when files still need migration or when a
manual case is found:

```bash
npx @gouvfr-lasuite/ui-codemod@1.0.0 migrate . --source all --check
```

The codemod handles JS, JSX, TS, TSX, Sass, CSS and `package.json`; it never
modifies lockfiles.

Namespace imports, dynamic package expressions and internal paths that were not
part of the former public exports are intentionally left unchanged and reported.

## Public paths

| Former import                                      | New import                                          |
| -------------------------------------------------- | --------------------------------------------------- |
| `@gouvfr-lasuite/ui-kit/icons`                     | `@gouvfr-lasuite/ui-components/icons`               |
| `@gouvfr-lasuite/ui-kit/style`                     | `@gouvfr-lasuite/ui-components/style`               |
| `@gouvfr-lasuite/ui-kit/fonts/Marianne`            | `@gouvfr-lasuite/ui-components/fonts/marianne`      |
| `@gouvfr-lasuite/ui-kit/sass/fonts`                | `@gouvfr-lasuite/ui-components/fonts/marianne`      |
| `@gouvfr-lasuite/cunningham-react/style`           | `@gouvfr-lasuite/ui-components/style`               |
| `@gouvfr-lasuite/cunningham-react/fonts`           | `@gouvfr-lasuite/ui-components/fonts/roboto`        |
| `@gouvfr-lasuite/cunningham-react/icons`           | `@gouvfr-lasuite/ui-components/fonts/material-icons` |
| `@gouvfr-lasuite/cunningham-react/sass/fonts`      | `@gouvfr-lasuite/ui-components/sass/fonts/roboto`   |
| `@gouvfr-lasuite/cunningham-react/sass/icons`      | `@gouvfr-lasuite/ui-components/sass/fonts/material-icons` |
| `@gouvfr-lasuite/cunningham-tokens/default-tokens` | `@gouvfr-lasuite/ui-tokens/default-tokens`          |

Named SVG imports from the former UI Kit root are split automatically between
the new package root and `/icons`. Aliases and type imports are preserved.

## Button sizes

The sizes of `Button` now have the names and heights of the Figma UI kit. The
default button keeps its height:

| Former name        | Height | New name          | Height   |
| ------------------ | ------ | ----------------- | -------- |
| `medium` (default) | 40px   | `large` (default) | 40px     |
| `small`            | 32px   | `medium`          | **28px** |
| `nano`             | 24px   | `small`           | 24px     |

The `button-sizes` command of the codemod renames the sizes of `Button` and
`LanguagePicker`, the `c__button--{size}` classes and the
`--c--components--button--{size}-*` tokens, in code, styles and the Cunningham
configuration. Preview the changes first:

```bash
npx @gouvfr-lasuite/ui-codemod@1.1.0 button-sizes .
```

Then apply them, **only once**:

```bash
npx @gouvfr-lasuite/ui-codemod@1.1.0 button-sizes . --write
```

`small` and `medium` are valid both before and after, with another height. A
second run would shift every size again, so commit the result right away. The
command refuses to run again when it finds a `large` button, but an application
that only had `small` and `nano` ones has none.

What to check by hand:

- the warnings of the command: sizes computed at runtime, or passed through a
  props object or a wrapper. For a wrapper such as
  `(props) => <Button {...props} />`, the warning points to the wrapper: rename the
  sizes given wherever it is used;
- `medium` and `small` buttons it could not see, as **TypeScript does not report
  them**: they compile and become 28px and 24px high. Only `nano` is an error;
- nested Sass selectors such as `.c__button { &--small { … } }`;
- layouts that relied on the 32px height.

Other changes to the buttons:

- **Paddings and gaps** follow each size, with 16px beside a label in a `large`
  button, 10px in `medium` and 9px in `small`, border included.
- **SVG icons** of the kit take the size of the button (24, 20 or 16px) when they
  have no `size` of their own, like the material icons.
- **Focus** draws a 2px ring, 2px away from the button, with `outline` instead of
  `box-shadow`. It no longer applies the hover background.
- **Toasts and alerts** keep their 32px high actions. Toasts size them with the
  new `--c--components--toast--action-height` token.

## Palette content colors

The content colors of the contextual palettes (`brand`, `red`, `orange`, `brown`,
`yellow`, `green`, `blue-1`, `blue-2`, `purple`, `pink` and `gray`) now have two
shades. `primary` keeps its name but **not its color**:

| Token       | Former shade | New shade, light themes | New shade, dark themes |
| ----------- | ------------ | ----------------------- | ---------------------- |
| `primary`   | 500          | **750**                 | **050**                |
| `secondary` | none         | 500                     | 500                    |

Nothing fails when the code is not updated: the colors only change on the page. To
keep the former ones, replace `primary` with `secondary` in:

- the `--c--contextuals--content--palette--{palette}--primary` custom properties;
- the `clr-content-palette-{palette}-primary` classes;
- the `contextuals.content.palette.{palette}.primary` tokens, including the ones
  overridden in a Cunningham configuration.

Do it before using the new `primary`, which is meant for text placed on the
`background.palette.{palette}.tertiary` of the same palette. The codemod does not
handle these colors.

## Repository deprecation checklist

After the three new packages have been published and verified in a real
consumer application by following [`RELEASING.md`](./RELEASING.md):

1. add a deprecation banner and a link to this guide to Cunningham;
2. disable its release and publication workflows;
3. transfer still-relevant issues to `suitenumerique/ui-kit`;
4. deprecate the three former npm packages with a link to this guide;
5. archive the Cunningham repository.

These remote operations are deliberately performed only after publication has
been validated.
