---
"@gouvfr-lasuite/ui-tokens": major
"@gouvfr-lasuite/ui-components": major
---

Add a high-contrast shade to the contextual content palettes. For `brand`,
`red`, `orange`, `brown`, `yellow`, `green`, `blue-1`, `blue-2`, `purple`,
`pink` and `gray`, the former `content.palette.*.primary` is now
`content.palette.*.secondary`, and `primary` becomes a darker shade in light
themes and a lighter one in dark themes.

`primary` still exists with another color, so nothing fails: use `secondary` where
the former color must be kept, and read the "Palette content colors" section of
the migration guide.
