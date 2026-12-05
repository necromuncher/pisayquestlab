import { cp, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webOutput = path.join(projectRoot, 'dist', 'browser');
const nativeAssets = path.join(projectRoot, 'androidApp', 'src', 'main', 'assets', 'public');

await stat(webOutput);
await rm(nativeAssets, { recursive: true, force: true });
await cp(webOutput, nativeAssets, { recursive: true });
console.log(`Copied Angular web bundle from ${webOutput} to ${nativeAssets}`);
