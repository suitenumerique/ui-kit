import jscodeshift from "jscodeshift";
import getParser from "jscodeshift/src/getParser.js";
import { PACKAGE_MAPPINGS, PACKAGES } from "./mappings.js";

/**
 * Former size name → name of the matching size since the Figma alignment.
 *
 * `medium` and `small` exist on both sides with a different height, so applying
 * the mapping twice shifts the sizes twice. `large` only exists on the new side:
 * finding it means that the code has already been migrated.
 */
export const BUTTON_SIZES = { nano: "small", small: "medium", medium: "large" };

const NEW_ONLY_SIZE = "large";
const SIZE_NAMES = [...Object.keys(BUTTON_SIZES), NEW_ONLY_SIZE].join("|");

const SOURCES = new Set([PACKAGES.components, ...Object.keys(PACKAGE_MAPPINGS)]);

// Components whose `size` prop is a button size.
const SIZED_COMPONENTS = new Set(["Button", "LanguagePicker"]);
const BUTTON_EXPORTS = new Set([...SIZED_COMPONENTS, "ButtonProps"]);

const TOKEN_NAMES = "(?:height|text-height|font-size|icon-font-size)";

// The `.c__button--medium` class, `--c--components--button--medium-height`, and
// the `"button", "medium-height"` keys of a Sass `map.get()`.
const STYLE_NAMES = new RegExp(
  `(?<![\\w-])(c__button--)(${SIZE_NAMES})(?![\\w-])|` +
    `(--c--components--button--)(${SIZE_NAMES})(?=-${TOKEN_NAMES}(?![\\w-]))|` +
    `(["']button["']\\s*,\\s*["'])(${SIZE_NAMES})(?=-${TOKEN_NAMES}["'])`,
  "g",
);
const TOKEN_KEY = new RegExp(`^(${SIZE_NAMES})-${TOKEN_NAMES}$`);

const parsers = { ".ts": "ts", ".tsx": "tsx" };
const parserOf = (filePath) =>
  parsers[filePath.match(/\.[^.]+$/)?.[0].toLowerCase()] ?? "babel";

const nameOf = (node) => node?.name ?? node?.value;
const isString = (node) =>
  (node?.type === "StringLiteral" || node?.type === "Literal") &&
  typeof node.value === "string";

const isSizeAttribute = (node) =>
  node.type === "JSXAttribute" && node.name.name === "size";

const lineAt = (text, offset) => text.slice(0, offset).split("\n").length;

const emptyResult = (output) => ({
  output,
  changed: false,
  issues: [],
  alreadyMigrated: [],
});

/** Renames the button classes and custom properties, in styles or in strings. */
export function transformButtonSizeStyles(sourceText, filePath) {
  const result = emptyResult(sourceText);
  result.output = sourceText.replace(
    STYLE_NAMES,
    (match, classPrefix, classSize, tokenPrefix, tokenSize, keyPrefix, keySize, offset) => {
      const size = classSize ?? tokenSize ?? keySize;
      if (size === NEW_ONLY_SIZE) {
        result.alreadyMigrated.push({ filePath, line: lineAt(sourceText, offset) });
        return match;
      }
      return `${classPrefix ?? tokenPrefix ?? keyPrefix}${BUTTON_SIZES[size]}`;
    },
  );
  result.changed = result.output !== sourceText;
  return result;
}

export function transformButtonSizes(sourceText, filePath) {
  // Most files of a project never mention a button: skip their parsing.
  if (!/button|LanguagePicker/i.test(sourceText)) return emptyResult(sourceText);

  const { issues, alreadyMigrated } = emptyResult(sourceText);
  const j = jscodeshift;
  let root;
  try {
    // Parsed without recast, whose positions are not those of the source text.
    root = j(getParser(parserOf(filePath)).parse(sourceText));
  } catch (error) {
    issues.push({ filePath, message: `Could not be parsed, left unchanged: ${error.message}` });
    return { output: sourceText, changed: false, issues, alreadyMigrated };
  }
  const visited = new Set();
  // Only the names are replaced in the source text. Printing the tree back
  // would also reformat the code around them.
  const edits = [];
  const rename = (literal, size) =>
    edits.push({ start: literal.start + 1, length: size.length, text: BUTTON_SIZES[size] });

  const report = (node, message) =>
    issues.push({ filePath, line: node.loc?.start?.line, message });

  // Renames the literals a size can resolve to. Returns false when a branch is
  // not a literal, so that the caller reports it once.
  const renameSize = (node) => {
    if (!node) return false;
    if (isString(node)) {
      visited.add(node);
      if (node.value === NEW_ONLY_SIZE) {
        alreadyMigrated.push({ filePath, line: node.loc?.start?.line });
      } else if (node.value in BUTTON_SIZES) {
        rename(node, node.value);
      }
      return true;
    }
    switch (node.type) {
      case "JSXExpressionContainer":
      case "TSAsExpression":
      case "TSSatisfiesExpression":
        return renameSize(node.expression);
      case "ConditionalExpression": {
        const consequent = renameSize(node.consequent);
        return renameSize(node.alternate) && consequent;
      }
      case "LogicalExpression": {
        const left = node.operator === "&&" || renameSize(node.left);
        return renameSize(node.right) && left;
      }
      case "Identifier":
        return node.name === "undefined";
      default:
        return false;
    }
  };

  const localNames = new Set();
  let importsButton = false;
  root.find(j.ImportDeclaration).forEach(({ node }) => {
    if (!SOURCES.has(node.source.value)) return;
    for (const specifier of node.specifiers) {
      if (specifier.type === "ImportNamespaceSpecifier") {
        report(node, "Namespace import: check the size of its buttons by hand.");
      }
      const name = nameOf(specifier.imported);
      if (BUTTON_EXPORTS.has(name)) importsButton = true;
      if (SIZED_COMPONENTS.has(name)) localNames.add(specifier.local?.name ?? name);
    }
  });

  root.find(j.JSXOpeningElement).forEach(({ node }) => {
    if (!localNames.has(node.name.name)) return;
    // A `size` written after spread props wins over theirs.
    const lastSize = node.attributes.findLastIndex(isSizeAttribute);
    node.attributes.forEach((attribute, index) => {
      if (attribute.type === "JSXSpreadAttribute" && index > lastSize) {
        report(attribute, "Props spread on a button: rename by hand the sizes they receive.");
      }
      if (isSizeAttribute(attribute) && !renameSize(attribute.value)) {
        report(attribute, "Dynamic button size: rename its values by hand.");
      }
    });
  });

  const renameTokenKey = (key) => {
    const [, size] = (isString(key) && key.value.match(TOKEN_KEY)) || [];
    if (size === NEW_ONLY_SIZE) {
      alreadyMigrated.push({ filePath, line: key.loc?.start?.line });
    } else if (size) {
      rename(key, size);
    }
  };

  // `button: { "medium-height": … }` in a Cunningham configuration.
  root.find(j.ObjectExpression).forEach((path) => {
    if (nameOf(path.parent.node.key) !== "button") return;
    for (const property of path.node.properties) renameTokenKey(property.key);
  });

  // `tokens.components.button["medium-height"]` where a token is read. Optional
  // chains are found too: they are a subtype of member expressions.
  root.find(j.MemberExpression, { computed: true }).forEach(({ node }) => {
    if (nameOf(node.object.property ?? node.object) === "button") renameTokenKey(node.property);
  });

  // Sizes reaching a button some other way: a props object, a wrapper, a type.
  if (importsButton) {
    root.find(j.ObjectProperty).forEach(({ node }) => {
      if (nameOf(node.key) !== "size" || !isString(node.value)) return;
      if (!(node.value.value in BUTTON_SIZES)) return;
      visited.add(node.value);
      report(node, `Size "${node.value.value}" in an object: rename it by hand if a button receives it.`);
    });
    root.find(j.StringLiteral, { value: "nano" }).forEach(({ node }) => {
      if (!visited.has(node)) report(node, 'Size "nano" no longer exists: rename it by hand.');
    });
  }

  let code = sourceText;
  for (const { start, length, text } of edits.sort((a, b) => b.start - a.start)) {
    code = code.slice(0, start) + text + code.slice(start + length);
  }
  const styles = transformButtonSizeStyles(code, filePath);
  return {
    output: styles.output,
    changed: styles.output !== sourceText,
    issues,
    alreadyMigrated: [...alreadyMigrated, ...styles.alreadyMigrated],
  };
}
