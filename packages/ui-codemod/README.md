# `@gouvfr-lasuite/ui-codemod`

One-off migration CLI for applications using UI Kit or Cunningham (both the
`@gouvfr-lasuite/cunningham-*` and legacy `@openfun/cunningham-*` packages). It is
distributed on npm only so that it can be executed with `npx`; it is not a
JavaScript library or an application dependency.

Preview the migration first:

```bash
npx @gouvfr-lasuite/ui-codemod@1.0.0 migrate . --source all
```

When the package is not already available, npx asks for confirmation, downloads
this exact version to the npm cache and runs it. It does not add the package to
the target project's `package.json`, lockfile or `node_modules`.

Apply the migration after reviewing the preview:

```bash
npx @gouvfr-lasuite/ui-codemod@1.0.0 migrate . --source all --write
```

Check a repository without modifying it:

```bash
npx @gouvfr-lasuite/ui-codemod@1.0.0 migrate . --source all --check
```

Use `--source ui-kit` or `--source cunningham` to restrict the migration. The
codemod handles JavaScript, JSX, TypeScript, TSX, Sass, CSS and `package.json`.
It never modifies lockfiles. Namespace imports, dynamic expressions and
non-public package paths are reported for manual migration.

## Button sizes

`Button` sizes were renamed to match Figma: `medium` is now `large`, `small` is
`medium` and `nano` is `small`. The `button-sizes` command applies the three
renames in one pass, to the `size` of `Button` and `LanguagePicker`, the
`c__button--{size}` classes and the `--c--components--button--{size}-*` tokens:

```bash
npx @gouvfr-lasuite/ui-codemod@1.1.0 button-sizes .
npx @gouvfr-lasuite/ui-codemod@1.1.0 button-sizes . --write
```

Unlike `migrate`, it is **not idempotent**: run `--write` only once, and commit
the result right away. It changes nothing and exits with 2 when it finds a
`large` button, the sign of a previous run, but an application that only had
`small` and `nano` buttons has none. Sizes it cannot follow, such as a
value computed at runtime or a props object, are reported for manual migration.
For a component that spreads its props on a `Button`, the warning points to that
component: rename the sizes given wherever it is used.

The CLI is the package's only public interface. Its internal transformation
modules are deliberately not exported.
