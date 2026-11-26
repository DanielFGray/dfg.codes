import { describe, expect, it } from "vitest";
import { assembleFileTree, getScaffolding } from "./node-preview-scaffolding";

describe("getScaffolding", () => {
  it("node: detects dependencies and the index entry, starts with node", () => {
    const userFiles = {
      "/src/index.js": "const express = require('express');\nimport chalk from 'chalk';",
    };
    const scaffolding = getScaffolding("node", userFiles, {});
    expect(scaffolding.startCmd).toEqual(["node", "src/index.js"]);
    expect(scaffolding.startLabel).toBe("$ node src/index.js");
    expect(JSON.parse(scaffolding.files["package.json"]).dependencies).toEqual({
      express: "latest",
      chalk: "latest",
    });
  });

  it("react: builds a Vite app with a jsx entry and react deps", () => {
    const scaffolding = getScaffolding("react", { "/App.js": "export default function App() {}" }, {});
    expect(scaffolding.startCmd).toEqual(["npm", "run", "dev"]);
    expect(scaffolding.files["main.jsx"]).toContain("import App from './App'");
    expect(scaffolding.files["vite.config.js"]).toContain("@vitejs/plugin-react");
    const pkg = JSON.parse(scaffolding.files["package.json"]);
    expect(pkg.dependencies).toMatchObject({ react: "latest", "react-dom": "latest" });
    expect(pkg.devDependencies.typescript).toBeUndefined();
  });

  it("react-ts: uses a tsx entry and adds typescript", () => {
    const scaffolding = getScaffolding(
      "react-ts",
      { "/App.tsx": "export default function App() {}" },
      {},
    );
    expect(scaffolding.files["main.tsx"]).toContain("import App from './App'");
    const pkg = JSON.parse(scaffolding.files["package.json"]);
    expect(pkg.devDependencies).toMatchObject({ typescript: "latest" });
  });

  it("vanilla-ts: serves the entry through Vite with typescript", () => {
    const scaffolding = getScaffolding("vanilla-ts", { "/index.ts": "console.log('hi')" }, {});
    expect(scaffolding.files["index.html"]).toContain('src="/index.ts"');
    expect(JSON.parse(scaffolding.files["package.json"]).devDependencies).toMatchObject({
      vite: "latest",
      typescript: "latest",
    });
  });
});

describe("assembleFileTree", () => {
  it("renames .js files to .jsx for React templates", () => {
    const scaffolding = getScaffolding("react", { "/App.js": "const App = 1" }, {});
    const tree = assembleFileTree("react", { "/App.js": "const App = 1" }, scaffolding);
    expect(tree["App.jsx"]).toEqual({ file: { contents: "const App = 1" } });
    expect(tree["App.js"]).toBeUndefined();
  });

  it("puts user files first and lets scaffolding overwrite them", () => {
    const scaffolding = getScaffolding("node", { "/index.js": "console.log(1)" }, {});
    const tree = assembleFileTree(
      "node",
      { "/index.js": "console.log(1)", "/extra.js": "const x = 2" },
      scaffolding,
    );
    expect(tree["index.js"]).toEqual({ file: { contents: "console.log(1)" } });
    expect(tree["extra.js"]).toEqual({ file: { contents: "const x = 2" } });
    expect(tree["package.json"]).toEqual({ file: { contents: scaffolding.files["package.json"] } });
  });
});
