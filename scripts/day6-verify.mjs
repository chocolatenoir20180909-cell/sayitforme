/**
 * Day 6 verification harness.
 * Bundles the real src modules with esbuild and exercises every guard with mocked
 * fetch / navigator / timers / image decoder. Run: node scripts/day6-verify.mjs
 */
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outdir = mkdtempSync(join(tmpdir(), 'sifm-day6-'));

await build({
  absWorkingDir: root,
  entryPoints: ['src/services/api.ts', 'src/utils/imageCompressor.ts'],
  outdir,
  outbase: join(root, 'src'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  logLevel: 'silent',
  define: {
    'import.meta.env.VITE_API_BASE_URL': JSON.stringify(
      'https://sayitforme-worker.sayitforme.workers.dev/api/generate'
    ),
  },
});

const api = await import(pathToFileURL(join(outdir, 'services/api.js')).href);
const img = await import(pathToFileURL(join(outdir, 'utils/imageCompressor.js')).href);

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, pass: true });
    console.log(`PASS  ${name}`);
  } catch (err) {
    results.push({ name, pass: false, error: err?.message || String(err) });
    console.log(`FAIL  ${name}\n      ${err?.message || err}`);
  }
}

/* ---------------- environment stubs ---------------- */

const originalFetch = globalThis.fetch;
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
const originalSetTimeout = globalThis.setTimeout;
let online = true;
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  get: () => ({ onLine: online }),
});

let fetchCalls = [];
function stubFetch(handler) {
  fetchCalls = [];
  globalThis.fetch = async (url, init) => {
    fetchCalls.push({ url, init });
    return handler(url, init, fetchCalls.length);
  };
}
function restoreFetch() {
  globalThis.fetch = originalFetch;
}

const jsonRes = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const VALID_REPLY = {
  summary: 'Your move is simple: ask for the itemized fee in writing.',
  options: [
    { id: 'A', strategy: 'The Bridge Builder', tag: 'Keep Good Terms', reply: 'Option A text' },
    { id: 'B', strategy: 'The Clear Boundary', tag: 'Firm & Fair', reply: 'Option B text' },
    { id: 'C', strategy: 'The Short Walk-Away', tag: 'Final Word', reply: 'Option C text' },
  ],
};

const TEXT_PAYLOAD = { text: 'My landlord is keeping $400 for cleaning.', scene: 'rent', tone: 'firm' };
const IMAGE_ONLY_PAYLOAD = {
  imageBase64: 'data:image/jpeg;base64,AAAA',
  scene: 'rent',
  tone: 'firm',
};

async function expectApiError(promise, kind, message) {
  let caught = null;
  try {
    await promise;
  } catch (err) {
    caught = err;
  }
  assert.ok(caught, 'expected the promise to reject');
  assert.equal(caught.name, 'ApiError');
  assert.equal(caught.kind, kind);
  assert.equal(caught.message, message);
  return caught;
}

/* ---------------- 1. empty submit ---------------- */

await test('empty input is blocked before the network (no request)', async () => {
  stubFetch(() => {
    throw new Error('fetch must not be called');
  });
  await expectApiError(
    api.generateResponse({ text: '   \n  ', scene: 'rent', tone: 'firm' }),
    'empty',
    api.USER_MESSAGES.emptyInput
  );
  assert.equal(fetchCalls.length, 0);
  restoreFetch();
});

/* ---------------- 2. file type / corrupt image guards ---------------- */

await test('file type guard allows JPG/PNG/WebP/HEIC and rejects other formats', async () => {
  const mk = (name, type) => new File([new Uint8Array([1, 2, 3])], name, { type });
  assert.equal(img.isSupportedImageFile(mk('a.jpg', 'image/jpeg')), true);
  assert.equal(img.isSupportedImageFile(mk('a.png', 'image/png')), true);
  assert.equal(img.isSupportedImageFile(mk('a.webp', 'image/webp')), true);
  assert.equal(img.isSupportedImageFile(mk('a.heic', 'image/heic')), true);
  assert.equal(img.isSupportedImageFile(mk('a.HEIC', '')), true);
  assert.equal(img.isSupportedImageFile(mk('a.gif', 'image/gif')), false);
  assert.equal(img.isSupportedImageFile(mk('a.pdf', 'application/pdf')), false);
  assert.equal(img.isSupportedImageFile(mk('a.txt', 'text/plain')), false);
  assert.equal(img.isSupportedImageFile(mk('a.svg', 'image/svg+xml')), false);

  let caught = null;
  try {
    await img.compressImage(mk('notes.txt', 'text/plain'));
  } catch (err) {
    caught = err;
  }
  assert.ok(caught);
  assert.equal(caught.message, img.IMAGE_ERRORS.unsupported);
});

await test('0-byte image is rejected with a clear message', async () => {
  const empty = new File([], 'empty.jpg', { type: 'image/jpeg' });
  let caught = null;
  try {
    await img.compressImage(empty);
  } catch (err) {
    caught = err;
  }
  assert.ok(caught);
  assert.equal(caught.message, img.IMAGE_ERRORS.empty);
});

await test('corrupted image that cannot be decoded is caught (no crash)', async () => {
  const hadReader = Object.getOwnPropertyDescriptor(globalThis, 'FileReader');
  const hadImage = Object.getOwnPropertyDescriptor(globalThis, 'Image');
  class FakeFileReader {
    readAsDataURL() {
      Promise.resolve().then(() => {
        this.result = 'data:image/jpeg;base64,AAAA';
        this.onload?.({ target: { result: this.result } });
      });
    }
  }
  class BrokenImage {
    set src(_value) {
      Promise.resolve().then(() => this.onerror?.());
    }
  }
  Object.defineProperty(globalThis, 'FileReader', { configurable: true, writable: true, value: FakeFileReader });
  Object.defineProperty(globalThis, 'Image', { configurable: true, writable: true, value: BrokenImage });

  try {
    const bad = new File([new Uint8Array([1, 2, 3])], 'broken.jpg', { type: 'image/jpeg' });
    let caught = null;
    try {
      await img.compressImage(bad);
    } catch (err) {
      caught = err;
    }
    assert.ok(caught);
    assert.equal(caught.message, img.IMAGE_ERRORS.unreadable);
  } finally {
    if (hadReader) Object.defineProperty(globalThis, 'FileReader', hadReader);
    else delete globalThis.FileReader;
    if (hadImage) Object.defineProperty(globalThis, 'Image', hadImage);
    else delete globalThis.Image;
  }
});

await test('valid image still compresses to a JPEG data URL (happy path)', async () => {
  const hadReader = Object.getOwnPropertyDescriptor(globalThis, 'FileReader');
  const hadImage = Object.getOwnPropertyDescriptor(globalThis, 'Image');
  const hadDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  class FakeFileReader {
    readAsDataURL() {
      Promise.resolve().then(() => {
        this.result = 'data:image/png;base64,AAAA';
        this.onload?.({ target: { result: this.result } });
      });
    }
  }
  class GoodImage {
    width = 2000;
    height = 1000;
    set src(_value) {
      Promise.resolve().then(() => this.onload?.());
    }
  }
  let drawn = null;
  let drawnCanvas = null;
  Object.defineProperty(globalThis, 'FileReader', { configurable: true, writable: true, value: FakeFileReader });
  Object.defineProperty(globalThis, 'Image', { configurable: true, writable: true, value: GoodImage });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    writable: true,
    value: {
      createElement: () => {
        const canvas = {
          width: 0,
          height: 0,
          exportType: null,
          exportQuality: null,
          getContext: () => ({
            drawImage: (...args) => {
              drawn = args;
            },
          }),
          toDataURL: (type, quality) => {
            drawnCanvas = canvas;
            canvas.exportType = type;
            canvas.exportQuality = quality;
            return 'data:image/jpeg;base64,' + 'A'.repeat(80);
          },
        };
        return canvas;
      },
    },
  });

  try {
    const good = new File([new Uint8Array([1, 2, 3])], 'shot.png', { type: 'image/png' });
    const dataUrl = await img.compressImage(good);
    assert.ok(dataUrl.startsWith('data:image/jpeg'));
    assert.ok(drawn, 'image should be drawn on the canvas');
    assert.equal(img.MAX_IMAGE_DIMENSION, 800);
    assert.equal(img.JPEG_EXPORT_QUALITY, 0.72);
    assert.equal(drawnCanvas.width, 800);
    assert.equal(drawnCanvas.height, 400);
    assert.equal(drawnCanvas.exportType, 'image/jpeg');
    assert.equal(drawnCanvas.exportQuality, 0.72);
  } finally {
    if (hadReader) Object.defineProperty(globalThis, 'FileReader', hadReader);
    else delete globalThis.FileReader;
    if (hadImage) Object.defineProperty(globalThis, 'Image', hadImage);
    else delete globalThis.Image;
    if (hadDocument) Object.defineProperty(globalThis, 'document', hadDocument);
    else delete globalThis.document;
  }
});

/* ---------------- 3. offline / network ---------------- */

await test('offline (navigator.onLine=false) fails fast with no request', async () => {
  online = false;
  stubFetch(() => {
    throw new Error('fetch must not be called while offline');
  });
  await expectApiError(
    api.generateResponse(TEXT_PAYLOAD),
    'network',
    api.USER_MESSAGES.offline
  );
  assert.equal(fetchCalls.length, 0);
  online = true;
  restoreFetch();
});

await test('TypeError: Failed to fetch maps to the no-internet message', async () => {
  online = true;
  stubFetch(() => {
    throw new TypeError('Failed to fetch');
  });
  await expectApiError(api.generateResponse(TEXT_PAYLOAD), 'network', api.USER_MESSAGES.offline);
  assert.equal(fetchCalls.length, 1);
  restoreFetch();
});

/* ---------------- 4. 30s timeout ---------------- */

await test('request aborts at exactly 30,000 ms and shows the timeout message', async () => {
  assert.equal(api.REQUEST_TIMEOUT_MS, 30000);
  assert.equal(api.REQUEST_TIMEOUT_MS, 30 * 1000);

  online = true;
  const observedDelays = [];
  globalThis.setTimeout = (fn, ms, ...args) => {
    observedDelays.push(ms);
    // Compress long request timers so the test finishes quickly.
    return originalSetTimeout(fn, ms >= 1000 ? 15 : ms, ...args);
  };
  stubFetch(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      })
  );

  try {
    await expectApiError(api.generateResponse(TEXT_PAYLOAD), 'timeout', api.USER_MESSAGES.timeout);
    assert.deepEqual(observedDelays, [30000]);
  } finally {
    globalThis.setTimeout = originalSetTimeout;
    restoreFetch();
  }
});

/* ---------------- 5. 429 rate limit ---------------- */

await test('HTTP 429 with Worker RATE_LIMITED code shows the rate-limit message', async () => {
  online = true;
  stubFetch(() =>
    jsonRes(429, { error: 'Too many requests. Please wait a moment and try again.', code: 'RATE_LIMITED' })
  );
  await expectApiError(
    api.generateResponse(TEXT_PAYLOAD),
    'rate_limit',
    api.USER_MESSAGES.rateLimited
  );
  restoreFetch();
});

await test('bare HTTP 429 (edge HTML body) still shows the rate-limit message', async () => {
  online = true;
  stubFetch(() => new Response('Too Many Requests', { status: 429 }));
  await expectApiError(
    api.generateResponse(TEXT_PAYLOAD),
    'rate_limit',
    api.USER_MESSAGES.rateLimited
  );
  restoreFetch();
});

/* ---------------- 6. 5xx / corrupted JSON / missing options ---------------- */

await test('HTTP 500/502/503 all show the temporary-snag message', async () => {
  online = true;
  for (const status of [500, 502, 503]) {
    stubFetch(() => jsonRes(status, { error: 'upstream failure', code: 'UPSTREAM_ERROR' }));
    await expectApiError(api.generateResponse(TEXT_PAYLOAD), 'server', api.USER_MESSAGES.server);
  }
  restoreFetch();
});

await test('200 with corrupted JSON body shows the temporary-snag message', async () => {
  online = true;
  stubFetch(() => new Response('{"summary": "broken', { status: 200 }));
  await expectApiError(api.generateResponse(TEXT_PAYLOAD), 'parse', api.USER_MESSAGES.server);
  restoreFetch();
});

await test('200 with missing / incomplete options array shows the temporary-snag message', async () => {
  online = true;
  const badBodies = [
    { summary: 'ok' },
    { summary: 'ok', options: [] },
    { summary: 'ok', options: VALID_REPLY.options.slice(0, 2) },
    { summary: 'ok', options: [{ ...VALID_REPLY.options[0], reply: '  ' }, VALID_REPLY.options[1], VALID_REPLY.options[2]] },
    { summary: '', options: VALID_REPLY.options },
  ];
  for (const body of badBodies) {
    stubFetch(() => jsonRes(200, body));
    await expectApiError(api.generateResponse(TEXT_PAYLOAD), 'parse', api.USER_MESSAGES.server);
  }
  restoreFetch();
});

/* ---------------- 7. unreadable screenshot fallbacks ---------------- */

await test('explicit UNREADABLE_IMAGE / LOW_CONFIDENCE signals show the screenshot guidance', async () => {
  online = true;
  stubFetch(() => jsonRes(422, { error: 'No readable text', code: 'UNREADABLE_IMAGE' }));
  await expectApiError(
    api.generateResponse(IMAGE_ONLY_PAYLOAD),
    'unreadable',
    api.USER_MESSAGES.unreadableImage
  );
  stubFetch(() => jsonRes(200, { error: 'low confidence', code: 'LOW_CONFIDENCE' }));
  await expectApiError(
    api.generateResponse(IMAGE_ONLY_PAYLOAD),
    'unreadable',
    api.USER_MESSAGES.unreadableImage
  );
  stubFetch(() => jsonRes(200, { ...VALID_REPLY, lowConfidence: true }));
  await expectApiError(
    api.generateResponse(IMAGE_ONLY_PAYLOAD),
    'unreadable',
    api.USER_MESSAGES.unreadableImage
  );
  restoreFetch();
});

await test('image-only PARSE_ERROR / empty options show the screenshot guidance', async () => {
  online = true;
  stubFetch(() => jsonRes(502, { error: 'Empty or unreadable response', code: 'PARSE_ERROR' }));
  await expectApiError(
    api.generateResponse(IMAGE_ONLY_PAYLOAD),
    'unreadable',
    api.USER_MESSAGES.unreadableImage
  );
  stubFetch(() => jsonRes(200, { summary: '', options: [] }));
  await expectApiError(
    api.generateResponse(IMAGE_ONLY_PAYLOAD),
    'unreadable',
    api.USER_MESSAGES.unreadableImage
  );
  restoreFetch();
});

/* ---------------- 8. success & follow-up retry ---------------- */

await test('valid reply resolves and posts to the production Worker URL', async () => {
  online = true;
  stubFetch(() => jsonRes(200, VALID_REPLY));
  const data = await api.generateResponse(TEXT_PAYLOAD);
  assert.deepEqual(data, VALID_REPLY);
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].url, 'https://sayitforme-worker.sayitforme.workers.dev/api/generate');
  assert.equal(fetchCalls[0].init.method, 'POST');
  assert.ok(fetchCalls[0].init.signal, 'AbortController signal must be attached');
  restoreFetch();
});

await test('follow-up failure then retry: first attempt fails cleanly, retry succeeds', async () => {
  online = true;
  const history = [
    { role: 'user', content: TEXT_PAYLOAD.text },
    { role: 'assistant', content: 'A. The Bridge Builder: Option A text' },
  ];
  stubFetch((_url, _init, callIndex) =>
    callIndex === 1 ? jsonRes(503, { error: 'busy', code: 'UPSTREAM_BUSY' }) : jsonRes(200, VALID_REPLY)
  );

  await expectApiError(
    api.generateResponse({ ...TEXT_PAYLOAD, text: 'Still no, final offer.', history }),
    'server',
    api.USER_MESSAGES.server
  );

  const retried = await api.generateResponse({ ...TEXT_PAYLOAD, text: 'Still no, final offer.', history });
  assert.deepEqual(retried, VALID_REPLY);
  assert.equal(fetchCalls.length, 2);
  restoreFetch();
});

/* ---------------- 9. static source guards ---------------- */

await test('App.tsx only deducts a free try after a validated reply (both flows)', async () => {
  const app = readFileSync(join(root, 'src/App.tsx'), 'utf8');
  const totalDeductions = (app.match(/freeTriesLeft: Math\.max\(0, prev\.freeTriesLeft - 1\)/g) || []).length;
  assert.equal(totalDeductions, 2, 'quota deduction must exist exactly once per flow');

  const genStart = app.indexOf('const handleGenerate = async');
  const followStart = app.indexOf('const handleFollowUp = async');
  const followImgStart = app.indexOf('const handleFollowUpImageChange');
  assert.ok(genStart > 0 && followStart > genStart && followImgStart > followStart);

  const genSection = app.slice(genStart, followStart);
  const followSection = app.slice(followStart, followImgStart);

  for (const [label, section] of [
    ['handleGenerate', genSection],
    ['handleFollowUp', followSection],
  ]) {
    const validations = (section.match(/isValidReplyPayload\(data\)/g) || []).length;
    const deductions = (section.match(/freeTriesLeft: Math\.max\(0, prev\.freeTriesLeft - 1\)/g) || []).length;
    assert.equal(validations, 1, `${label} must validate the reply payload`);
    assert.equal(deductions, 1, `${label} must deduct once`);
    assert.ok(
      section.indexOf('isValidReplyPayload(data)') < section.indexOf('prev.freeTriesLeft - 1'),
      `${label} must validate before deducting`
    );
    const catchStart = section.indexOf('} catch (err) {');
    const finallyStart = section.indexOf('} finally {');
    assert.ok(catchStart > 0 && finallyStart > catchStart, `${label} catch/finally present`);
    const catchBlock = section.slice(catchStart, finallyStart);
    assert.ok(
      !/freeTriesLeft|setUser\(/.test(catchBlock),
      `${label} catch block must never touch quota`
    );
    assert.ok(
      /InFlightRef\.current\) return/.test(section),
      `${label} must guard against double submit`
    );
  }
});

await test('production build points to the Cloudflare Worker, with no test hosts in runtime code', async () => {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|tsx|html|css)$/.test(name)) files.push(full);
    }
  };
  walk(join(root, 'src'));
  for (const f of ['index.html', 'privacy.html', 'terms.html', 'vite.config.ts']) {
    files.push(join(root, f));
  }

  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(text), `test host found in ${file}`);
  }
  const apiSrc = readFileSync(join(root, 'src/services/api.ts'), 'utf8');
  assert.ok(apiSrc.includes('https://sayitforme-worker.sayitforme.workers.dev/api/generate'));
  assert.ok(apiSrc.includes('PRODUCTION_API_BASE_URL'));

  const envText = readFileSync(join(root, '.env'), 'utf8');
  assert.ok(envText.includes('VITE_API_BASE_URL=https://sayitforme-worker.sayitforme.workers.dev/api/generate'));

  // Production/TestFlight builds must never silently switch to static mock replies.
  const appSrc = readFileSync(join(root, 'src/App.tsx'), 'utf8');
  assert.ok(!/\bfrom\s+['"]\.\/data\/mockResponses['"]/.test(appSrc), 'no static mock import in App.tsx');
  assert.ok(appSrc.includes("import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_MOCK === 'true'"));
});

await test('store prices use live RevenueCat data with standard fallback cards as a safety net', async () => {
  const purchasesSrc = readFileSync(join(root, 'src/services/purchases.ts'), 'utf8');
  const configSrc = readFileSync(join(root, 'src/config.ts'), 'utf8');
  const paywallSrc = readFileSync(join(root, 'src/components/PaywallModal.tsx'), 'utf8');

  // Public RevenueCat key is embedded so cloud CI builds can never ship a fake placeholder key.
  assert.ok(/appl_[A-Za-z0-9]{10,}/.test(configSrc), 'public RevenueCat key must be embedded in config.ts');
  assert.ok(!configSrc.includes('placeholder_key'), 'config.ts must not fall back to a placeholder key');
  assert.ok(configSrc.includes('import.meta.env.VITE_REVENUECAT_IOS_KEY'), 'env override must stay supported');

  // Standard fallback cards: $7.99/mo, $39.99/yr, Save 58%, flagged isFallback.
  assert.ok(purchasesSrc.includes('PRO_FALLBACK_PRICES'));
  assert.ok(/\$7\.99/.test(purchasesSrc) && /\$39\.99/.test(purchasesSrc));
  assert.ok(/savingsPercent:\s*58/.test(purchasesSrc));
  assert.ok(purchasesSrc.includes('getFallbackOfferings()'));
  assert.ok(purchasesSrc.includes('isFallback: true'));
  assert.ok(purchasesSrc.includes('isFallback: false'));

  // Paywall renders price cards (live or fallback), retries, and keeps Restore Purchases.
  assert.ok(paywallSrc.includes('isFallbackOfferings'));
  assert.ok(paywallSrc.includes('OFFERINGS_MESSAGES.fallbackNotice'));
  assert.ok(paywallSrc.includes('Try Live Prices'));
  assert.ok(paywallSrc.includes('getOfferings()'));
  assert.ok(paywallSrc.includes('handleRetryOfferings'));
  assert.ok(paywallSrc.includes('Restore Purchases'));
  assert.ok(purchasesSrc.includes('OFFERINGS_MESSAGES.storeNotReady'));
  assert.ok(purchasesSrc.includes("status: 'unavailable'"));
});

await test('user-facing copy has no banned terms or technical jargon', async () => {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|tsx|html)$/.test(name)) files.push(full);
    }
  };
  walk(join(root, 'src'));
  for (const f of ['index.html', 'privacy.html', 'terms.html']) files.push(join(root, f));

  const banned = [new RegExp('la' + 'wyer', 'i'), new RegExp('attor' + 'ney', 'i'), new RegExp('le' + 'gal advice', 'i'), /\bcanvas\b/i, /localhost/i];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    // src/services/api.ts is internal plumbing; user copy checks focus on everything else.
    if (file.endsWith('api.ts')) continue;
    const patterns = file.endsWith('.html') ? [...banned, /base64/i, /\bAPI\b/] : banned;
    for (const re of patterns) {
      // The word "canvas" here is only the browser drawing surface API, never user copy.
      if (file.endsWith('imageCompressor.ts') && re.source === '\\bcanvas\\b') continue;
      const match = text.match(re);
      assert.ok(!match, `${re} found in ${file}`);
    }
  }
});

/* ---------------- summary ---------------- */

rmSync(outdir, { recursive: true, force: true });
restoreFetch();
globalThis.setTimeout = originalSetTimeout;
if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length > 0) {
  console.log('FAILED:', failed.map((f) => f.name).join(' | '));
  process.exit(1);
}
