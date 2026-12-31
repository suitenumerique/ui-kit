import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { transformButtonSizes, transformButtonSizeStyles } from "../dist/button-sizes.js";

const cli = resolve(dirname(fileURLToPath(import.meta.url)), "../dist/cli.js");
const from = `from "@gouvfr-lasuite/ui-components";\n`;

test("renames every former size in one pass", () => {
  const input = `import { Button } ${from}const a = <><Button size="nano" /><Button size="small" /><Button size="medium" /><Button /></>;\n`;
  const result = transformButtonSizes(input, "example.tsx");
  assert.match(
    result.output,
    /<Button size="small" \/><Button size="medium" \/><Button size="large" \/><Button \/>/,
  );
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.alreadyMigrated, []);
});

test("changes nothing but the names", () => {
  const input = `import { Button } ${from.trim()}\r\nexport const A = () => (\r\n\t<Button size='small'   icon={ <i/> }>\r\n\t\tDo it\r\n\r\n\t</Button>\r\n)\r\n`;
  const result = transformButtonSizes(input, "example.tsx");
  assert.equal(result.output, input.replace("'small'", "'medium'"));
});

test("reports a file it cannot parse and leaves it unchanged", () => {
  const input = `import { Button ${from}`;
  const result = transformButtonSizes(input, "example.tsx");
  assert.equal(result.output, input);
  assert.match(result.issues[0].message, /Could not be parsed/);
});

test("follows aliases, the language picker and the former packages", () => {
  const input = `import { Button as Action, LanguagePicker } from "@gouvfr-lasuite/ui-kit";\nconst a = <><Action size="nano" /><LanguagePicker size="small" /></>;\n`;
  const { output } = transformButtonSizes(input, "example.tsx");
  assert.match(output, /<Action size="small" \/><LanguagePicker size="medium" \/>/);
});

test("leaves the size of other components unchanged", () => {
  const input = `import { Button, Loader, UserAvatar } ${from}import { Button as Other } from "./button";\nconst a = <><Button><UserAvatar size="small" /></Button><Loader size="medium" /><Other size="small" /></>;\n`;
  const result = transformButtonSizes(input, "example.tsx");
  assert.equal(result.output, input);
  assert.equal(result.changed, false);
});

test("renames the literals of conditional and fallback sizes", () => {
  const input = `import { Button } ${from}const a = <><Button size={mobile ? "small" : "medium"} /><Button size={size ?? "nano"} /></>;\n`;
  const result = transformButtonSizes(input, "example.tsx");
  assert.match(result.output, /size=\{mobile \? "medium" : "large"\}/);
  assert.match(result.output, /size=\{size \?\? "small"\}/);
  // `size` itself may still hold a former name.
  assert.equal(result.issues.length, 1);
  assert.match(result.issues[0].message, /Dynamic button size/);
});

test("reports the sizes it cannot follow to a button", () => {
  const input = `import { Button, type ButtonProps } ${from}const props = { size: "small" };\ntype Size = "nano" | "wide";\nconst a = <Button size={size} />;\n`;
  const result = transformButtonSizes(input, "example.tsx");
  assert.equal(result.output, input);
  assert.deepEqual(result.issues.map(({ line }) => line).sort(), [2, 3, 4]);
});

test("reports the props spread on a button, unless a size follows them", () => {
  const input = `import { Button } ${from}const Wrapper = (props) => <Button {...props} />;\nconst Fixed = (props) => <Button {...props} size="small" />;\nconst Default = (props) => <Button size="small" {...props} />;\nconst Other = (props) => <Card {...props} />;\n`;
  const result = transformButtonSizes(input, "example.tsx");
  assert.deepEqual(result.issues.map(({ line }) => line), [2, 4]);
  assert.match(result.issues[0].message, /Props spread on a button/);
  assert.match(result.output, /<Button \{\.\.\.props\} size="medium" \/>/);
  assert.match(result.output, /<Button size="medium" \{\.\.\.props\} \/>/);
});

test("renames the tokens where they are read", () => {
  const code = transformButtonSizes(
    `const a = tokens.components.button["medium-height"];\nconst b = theme?.button?.['nano-font-size'];\nconst c = components.modal["medium-height"];\nconst d = button["border-radius"];\n`,
    "example.ts",
  );
  assert.equal(
    code.output,
    `const a = tokens.components.button["large-height"];\nconst b = theme?.button?.['small-font-size'];\nconst c = components.modal["medium-height"];\nconst d = button["border-radius"];\n`,
  );
  const migrated = transformButtonSizes(`const a = button["large-height"];\n`, "example.ts");
  assert.deepEqual(migrated.alreadyMigrated, [{ filePath: "example.ts", line: 1 }]);

  const sass = transformButtonSizeStyles(
    `.a { height: map.get($themes, "default", "components", "button", "small-height"); width: map.get($themes, "modal", "small-height"); }\n`,
    "example.scss",
  );
  assert.equal(
    sass.output,
    `.a { height: map.get($themes, "default", "components", "button", "medium-height"); width: map.get($themes, "modal", "small-height"); }\n`,
  );
});

test("renames classes, custom properties and theme tokens", () => {
  const styles = transformButtonSizeStyles(
    `.c__button--small.c__button--icon-only { height: var(--c--components--button--medium-height); font-size: var(--c--components--button--nano-icon-font-size); }\n.my-c__button--smaller {}\n`,
    "example.scss",
  );
  assert.equal(
    styles.output,
    `.c__button--medium.c__button--icon-only { height: var(--c--components--button--large-height); font-size: var(--c--components--button--small-icon-font-size); }\n.my-c__button--smaller {}\n`,
  );

  const theme = transformButtonSizes(
    `export default { components: { button: { "medium-height": "44px", "nano-font-size": "11px", "font-weight": 600 }, modal: { "medium-height": "1px" } } };\n`,
    "cunningham.ts",
  );
  assert.match(theme.output, /button: \{ "large-height": "44px", "small-font-size": "11px", "font-weight": 600 \}/);
  assert.match(theme.output, /modal: \{ "medium-height": "1px" \}/);

  const code = transformButtonSizes(`expect($button).toHaveClass("c__button--small");\n`, "example.spec.ts");
  assert.match(code.output, /"c__button--medium"/);
});

test("CLI previews, writes once, then refuses to shift the sizes again", async () => {
  const directory = await mkdtemp(resolve(tmpdir(), "ui-codemod-"));
  const component = resolve(directory, "example.tsx");
  const stylesheet = resolve(directory, "example.scss");
  const input = `import { Button } ${from}export const A = () => <><Button size="medium" /><Button size="small" /></>;\n`;
  await writeFile(component, input);
  await writeFile(stylesheet, ".c__button--nano { width: 1px; }\n");
  const run = (...args) =>
    spawnSync(process.execPath, [cli, "button-sizes", directory, ...args], { encoding: "utf8" });

  const preview = run();
  assert.equal(preview.status, 0);
  assert.match(preview.stdout, /2 file\(s\) to update/);
  assert.equal(await readFile(component, "utf8"), input);

  assert.equal(run("--write").status, 0);
  const migrated = await readFile(component, "utf8");
  assert.match(migrated, /<Button size="large" \/><Button size="medium" \/>/);
  assert.equal(await readFile(stylesheet, "utf8"), ".c__button--small { width: 1px; }\n");

  const again = run("--write");
  assert.equal(again.status, 2);
  assert.match(again.stderr, /already used/);
  assert.equal(await readFile(component, "utf8"), migrated);
  assert.equal(await readFile(stylesheet, "utf8"), ".c__button--small { width: 1px; }\n");
  await rm(directory, { recursive: true, force: true });
});
