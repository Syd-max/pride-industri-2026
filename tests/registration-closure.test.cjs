const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { NextRequest } = require('next/server');

function loadSource(file, imports = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  new Function('require', 'exports', code)(name => imports[name] ?? require(name), exports);
  return exports;
}

const config = loadSource('src/config/event.ts');
const utils = loadSource('src/lib/utils.ts');
const closed = loadSource('src/components/ui/RegistrationClosed.tsx', { '@/config/event': config });
const imports = {
  '@/config/event': config,
  '@/lib/utils': { ...utils, isRateLimited: () => { throw new Error('Closure must run before rate limiting'); } },
  '@/lib/supabase/server': { createAdminClient: () => { throw new Error('Closed registration must not access the database'); } },
  '@/lib/supabase/client': { createClient: () => { throw new Error('Closed registration must not upload files'); } },
  '@/lib/storage': {}, '@/lib/server-image': {}, '@/lib/registration-qr': {}, '@/lib/store': {}, '@/lib/visitor-forms': {},
  '@/components/ui/RegistrationClosed': closed,
};

test('both competition and visitor submissions are rejected before parsing or writing data', async () => {
  assert.equal(config.EVENT_CONFIG.registration.isOpen, false);
  for (const [file, cases] of [
    ['src/app/api/register/route.ts', [{ competition_id: 'video-lokal' }, { competition_id: 'desain-kemasan' }]],
    ['src/app/api/visitor-forms/route.ts', [{ visitor_type: 'booth' }, { visitor_type: 'umum' }]],
  ]) {
    const route = loadSource(file, imports);
    for (const body of [...cases, '{invalid json']) {
      const request = new NextRequest('https://local/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
      const response = await route.POST(request);
      assert.equal(response.status, 410);
      assert.equal((await response.json()).code, 'REGISTRATION_CLOSED');
      assert.equal(request.bodyUsed, false);
    }
  }
});

test('all four registration pages show the closure notice without form inputs', () => {
  for (const [file, props] of [
    ['src/app/competition/video-lokal/page.tsx', {}],
    ['src/app/competition/desain-kemasan/page.tsx', {}],
    ['src/components/forms/VisitorForm.tsx', { type: 'booth' }],
    ['src/components/forms/VisitorForm.tsx', { type: 'umum' }],
  ]) {
    const page = loadSource(file, imports).default;
    const html = renderToStaticMarkup(React.createElement(page, props));
    assert(html.includes('Pendaftaran Ditutup'));
    assert(!/<form[\s>]|<input[\s>]/i.test(html));
  }
});
