import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildProgram } from "../src/cli.js";

const here = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  readFileSync(resolve(here, "../package.json"), "utf8"),
) as { version: string };

describe("context-mold CLI", () => {
  it("exposes the version from package.json", () => {
    const program = buildProgram();
    expect(program.version()).toBe(pkg.version);
  });

  it("registers the five planned commands", () => {
    const program = buildProgram();
    const names = program.commands.map((c) => c.name()).sort();
    expect(names).toEqual(["doctor", "drift", "init", "session", "status"]);
  });

  it("has an init command with a description", () => {
    const program = buildProgram();
    const init = program.commands.find((c) => c.name() === "init");
    expect(init).toBeDefined();
    expect(init?.description().length).toBeGreaterThan(0);
  });
});
