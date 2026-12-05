import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const projectRoot = process.cwd();
const environment = { ...process.env };

async function isJdk(directory) {
  try {
    await stat(path.join(directory, 'bin', 'java.exe'));
    return true;
  } catch {
    return false;
  }
}

if (!(await isJdk(environment.JAVA_HOME ?? ''))) {
  let candidates = [];
  for (const root of [
    'C:\\Program Files\\Eclipse Adoptium',
    'C:\\Program Files\\Java',
    'C:\\Program Files\\Microsoft',
    'C:\\Program Files\\Zulu',
  ]) {
    try {
      const entries = await readdir(root, { withFileTypes: true });
      candidates.push(...entries.filter((entry) => entry.isDirectory()).map((entry) => path.join(root, entry.name)));
    } catch {
      // Try the next standard Windows JDK installation directory.
    }
  }
  candidates.sort().reverse();
  const found = [];
  for (const candidate of candidates) {
    if (await isJdk(candidate)) found.push(candidate);
  }
  if (!found.length) {
    throw new Error('JDK 21 was not found. Install JDK 21 and set JAVA_HOME to its installation directory.');
  }
  environment.JAVA_HOME = found[0];
  console.log(`Using JAVA_HOME=${environment.JAVA_HOME}`);
}

const gradle = spawnSync(
  process.platform === 'win32' ? 'gradlew.bat' : './gradlew',
  [':androidApp:assembleDebug'],
  { cwd: projectRoot, env: environment, stdio: 'inherit', shell: process.platform === 'win32' },
);
if (gradle.error) throw gradle.error;
process.exit(gradle.status ?? 1);
