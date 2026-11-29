// Takes the 4 Rimba Rumble screenshots with headless Chromium (Playwright).
// Reads scenes from shots.json, waits for the staged frame to signal
// readiness, and saves each shot as a JPEG at or under 256 KiB.
//
// Usage: node shots-take.mjs [--base http://localhost:8080]
// Expects serve.ts running on the same base URL.

import { createHash } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// playwright-core lives in the shared pw-tools install; resolve it through
// the CommonJS loader so NODE_PATH is honoured:
// NODE_PATH=~/workspace/projek-airdrop/makefun/pw-tools/node_modules node shots-take.mjs
const { chromium } = createRequire(import.meta.url)('playwright-core');

// The Meta Chromium build refuses to start without a Hatch WebGL domain
// policy: a contract file (version line, then sorted domains, trailing
// newline) plus its sha256, passed as switches. The game uses 2D canvas
// only, so the listed domain is just a valid placeholder for startup.
function webglPolicyArgs() {
  const text = 'hatch-webgl-allowed-domains-v1\nexample.com\n';
  const file = join(tmpdir(), 'rimba-webgl-policy.txt');
  writeFileSync(file, text);
  const sha = createHash('sha256').update(text).digest('hex');
  return [
    `--hatch-webgl-allowed-domains-file=${file}`,
    `--hatch-webgl-allowed-domains-sha256=${sha}`,
  ];
}

const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = JSON.parse(readFileSync(join(HERE, 'shots.json'), 'utf8'));
const MAX_BYTES = 262144;
const CHROME = process.env.CHROME_PATH || '/opt/meta-chromium/chrome';

const baseArg = process.argv.find((a) => a.startsWith('--base='));
const base = baseArg ? baseArg.slice('--base='.length) : null;
// Default: load the game straight from disk (no server needed, and the
// sandboxed Chromium blocks localhost loads). Pass --base=http://host:port
// to shoot through a running serve.ts instead.
const gameUrl = (scene) =>
  base
    ? `${base}/?shot=${scene.shot}&seed=${scene.seed}`
    : `file://${join(HERE, 'game', 'index.html')}?shot=${scene.shot}&seed=${scene.seed}`;

async function takeShot(browser, scene, quality) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (error) => errors.push(String(error)));
  const url = gameUrl(scene);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__rimbaShot && window.__rimbaShot.ready, null, { timeout: 30000 });
  const outPath = join(HERE, 'screenshots', scene.file);
  const buffer = await page.screenshot({ type: 'jpeg', quality });
  writeFileSync(outPath, buffer);
  await page.close();
  return { bytes: buffer.length, errors };
}

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--no-sandbox', '--allow-file-access-from-files', '--disable-features=LocalNetworkAccessChecks', ...webglPolicyArgs()],
});
try {
  for (const scene of SHOTS.scenes) {
    let quality = 84;
    let result = await takeShot(browser, scene, quality);
    while (result.bytes > MAX_BYTES && quality > 55) {
      quality -= 8;
      result = await takeShot(browser, scene, quality);
    }
    const size = statSync(join(HERE, 'screenshots', scene.file)).size;
    console.log(`${scene.file}: ${scene.shot} seed=${scene.seed} quality=${quality} bytes=${size}${result.errors.length ? ` ERRORS: ${result.errors.join(' | ')}` : ''}`);
    if (size > MAX_BYTES) throw new Error(`${scene.file} still over 256 KiB at quality ${quality}`);
    if (result.errors.length > 0) throw new Error(`${scene.file} had console errors: ${result.errors.join(' | ')}`);
  }
  console.log('all screenshots ok');
} finally {
  await browser.close();
}
