import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { zipSync } from "fflate";

const root = path.resolve("offline");
const packageJson = JSON.parse(await readFile("package.json", "utf8"));
const entries = {};
// ZIP stores local calendar fields, so use local midnight on every platform.
const fixedTimestamp = new Date(1980, 0, 1, 0, 0, 0);

async function collectFiles(directory) {
  const children = await readdir(directory, { withFileTypes: true });
  children.sort((left, right) => left.name.localeCompare(right.name, "en"));

  for (const child of children) {
    const absolutePath = path.join(directory, child.name);
    if (child.isDirectory()) {
      await collectFiles(absolutePath);
      continue;
    }
    if (!child.isFile()) continue;

    const relativePath = path.relative(root, absolutePath).split(path.sep).join("/");
    entries[`offline/${relativePath}`] = [
      new Uint8Array(await readFile(absolutePath)),
      { mtime: fixedTimestamp },
    ];
  }
}

await collectFiles(root);
const archive = zipSync(entries, { level: 9 });
await writeFile("PDF-정리함-offline.zip", archive);
await writeFile(`PDF-organizer-offline-v${packageJson.version}.zip`, archive);
