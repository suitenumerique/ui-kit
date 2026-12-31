---
"@gouvfr-lasuite/ui-components": major
---

Align the `Button` sizes with Figma. `large` (40px, the default), `medium`
(28px) and `small` (24px) replace `medium` (40px), `small` (32px) and `nano`
(24px), and the `--c--components--button--{size}-*` tokens and
`c__button--{size}` classes are renamed the same way. Paddings, gaps, icon sizes
and the focus ring match Figma too.

`small` and `medium` still compile with another height: run
`npx @gouvfr-lasuite/ui-codemod button-sizes` once, and read the "Button sizes"
section of the migration guide.
