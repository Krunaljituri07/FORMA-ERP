import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const required = [
  "index.html",
  "package.json",
  "tailwind.config.js",
  "postcss.config.js",
  "vite.config.ts",
  "tsconfig.json",
  "src/main.tsx",
  "src/App.tsx",
  "src/index.css",
  "src/styles/ardena-glass.css",
  "src/types/erp.ts",
  "src/data/initialData.ts",
  "src/engine/formaEngine.js",
  "src/assets/backdrop-dark.jpg",
  "src/assets/backdrop-light.jpg",
];

const missing = required.filter((rel) => !fs.existsSync(path.join(root, rel)));
if (missing.length > 0) {
  console.error("Missing required files:", missing);
  process.exit(1);
}
console.log("All", required.length, "required React/TS/JS/CSS/HTML project files verified.");
