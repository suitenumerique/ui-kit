import path from "path";
import { Generator, resolveRefs, resolveRefValue } from "Generators/index";
import Config from "Config";
import { put } from "Utils/Files";
import { Tokens } from "TokensGenerator";

const sortKeys = (obj: unknown): unknown => {
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return obj;
  const record = obj as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(record)
      .sort()
      .map((k) => [k, sortKeys(record[k])])
  );
};

export const jsGenerator: Generator = async (tokens, opts) => {
  tokens = resolveRefs(tokens, resolveRefValue);
  const dest = path.join(opts.path, Config.tokenFilename + ".js");
  put(dest, await jsGeneratorContent(tokens));
};

export const jsGeneratorContent = async (tokens: Tokens) => {
  const variable = JSON.stringify(sortKeys(tokens));
  return `export const tokens = ${variable};`;
};
