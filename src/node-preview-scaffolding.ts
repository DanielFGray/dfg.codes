// Scaffolding: the files and start command a sandbox template needs, and the
// mount tree built from the user's files plus that scaffolding. Pure assembly —
// no WebContainer process orchestration lives here.

export interface Scaffolding {
  files: Record<string, string>;
  startCmd: string[];
  startLabel: string;
}

/**
 * Build scaffolding files and start command for each template type.
 */
export function getScaffolding(
  template: string,
  userFiles: Record<string, string>,
  extraDeps: Record<string, string>,
): Scaffolding {
  // --- Node template: auto-detect deps, run node directly ---
  if (template === "node") {
    const deps: Record<string, string> = { ...extraDeps };

    for (const code of Object.values(userFiles)) {
      for (const m of code.matchAll(/require\(['"]([^./][^'"]*)['"]\)/g)) {
        const pkg = m[1].split("/")[0];
        if (!deps[pkg]) deps[pkg] = "latest";
      }
      for (const m of code.matchAll(/from\s+['"]([^./][^'"]*)['"]/g)) {
        const pkg = m[1].split("/")[0];
        if (!deps[pkg]) deps[pkg] = "latest";
      }
    }

    const entryPath = Object.keys(userFiles).find((f) => /\/index\.(js|ts)$/.test(f));
    const entryName = entryPath
      ? entryPath.startsWith("/")
        ? entryPath.slice(1)
        : entryPath
      : "index.js";

    return {
      files: {
        "package.json": JSON.stringify({ name: "sandbox", dependencies: deps }, null, 2),
      },
      startCmd: ["node", entryName],
      startLabel: `$ node ${entryName}`,
    };
  }

  // --- React / React-TS template: Vite + React ---
  if (template === "react" || template === "react-ts") {
    const isTs = template === "react-ts";
    const ext = isTs ? "tsx" : "jsx";

    const appFile = Object.keys(userFiles).find((f) => /\/(App|app)\.(js|jsx|ts|tsx)$/.test(f));
    const appBaseName = appFile
      ? (appFile.startsWith("/") ? appFile.slice(1) : appFile).replace(/\.(js|jsx|ts|tsx)$/, "")
      : "App";

    const deps: Record<string, string> = {
      react: "latest",
      "react-dom": "latest",
      ...extraDeps,
    };
    const devDeps: Record<string, string> = {
      vite: "latest",
      "@vitejs/plugin-react": "latest",
      ...(isTs ? { typescript: "latest" } : {}),
    };

    const viteConfig = `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react({ include: /\\.(js|jsx|ts|tsx)$/ })],
})`;

    const mainFile = `import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './${appBaseName}'

createRoot(document.getElementById('root')).render(<App />)`;

    const indexHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body>
  <div id="root"></div>
  <script type="module" src="/main.${ext}"></script>
</body>
</html>`;

    return {
      files: {
        "package.json": JSON.stringify(
          {
            name: "sandbox",
            private: true,
            scripts: { dev: "vite" },
            dependencies: deps,
            devDependencies: devDeps,
          },
          null,
          2,
        ),
        "vite.config.js": viteConfig,
        "index.html": indexHtml,
        [`main.${ext}`]: mainFile,
      },
      startCmd: ["npm", "run", "dev"],
      startLabel: "$ npm run dev",
    };
  }

  // --- Vanilla-TS template: Vite + TypeScript ---
  if (template === "vanilla-ts") {
    const entryFile = Object.keys(userFiles).find((f) => /\/index\.(ts|js)$/.test(f));
    const entrySrc = entryFile
      ? "/" + (entryFile.startsWith("/") ? entryFile.slice(1) : entryFile)
      : "/index.ts";

    const indexHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body>
  <div id="app"></div>
  <script type="module" src="${entrySrc}"></script>
</body>
</html>`;

    return {
      files: {
        "package.json": JSON.stringify(
          {
            name: "sandbox",
            private: true,
            scripts: { dev: "vite" },
            devDependencies: {
              vite: "latest",
              typescript: "latest",
              ...extraDeps,
            },
          },
          null,
          2,
        ),
        "index.html": indexHtml,
      },
      startCmd: ["npm", "run", "dev"],
      startLabel: "$ npm run dev",
    };
  }

  // --- Fallback: vanilla JS with Vite ---
  const entryFile = Object.keys(userFiles).find((f) => /\/index\.(js|ts)$/.test(f)) || "/index.js";
  const entrySrc = entryFile.startsWith("/") ? entryFile : "/" + entryFile;

  const indexHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body>
  <div id="app"></div>
  <script type="module" src="${entrySrc}"></script>
</body>
</html>`;

  return {
    files: {
      "package.json": JSON.stringify(
        {
          name: "sandbox",
          private: true,
          scripts: { dev: "vite" },
          devDependencies: { vite: "latest", ...extraDeps },
        },
        null,
        2,
      ),
      "index.html": indexHtml,
    },
    startCmd: ["npm", "run", "dev"],
    startLabel: "$ npm run dev",
  };
}

/**
 * Assemble the WebContainer mount tree from the user's files and the template's
 * scaffolding. User files land first, then scaffolding overwrites any path it
 * owns. For React templates, .js files are renamed .jsx so Vite parses the JSX.
 */
export function assembleFileTree(
  template: string,
  userFiles: Record<string, string>,
  scaffolding: Scaffolding,
): Record<string, { file: { contents: string } }> {
  const tree: Record<string, { file: { contents: string } }> = {};

  const isReact = template === "react" || template === "react-ts";

  for (const [filePath, code] of Object.entries(userFiles)) {
    let name = filePath.startsWith("/") ? filePath.slice(1) : filePath;
    if (isReact && name.endsWith(".js")) {
      name = name.replace(/\.js$/, ".jsx");
    }
    tree[name] = { file: { contents: code } };
  }

  for (const [path, contents] of Object.entries(scaffolding.files)) {
    tree[path] = { file: { contents } };
  }

  return tree;
}
