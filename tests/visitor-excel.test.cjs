const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const ExcelJS = require('exceljs');
const { NextRequest } = require('next/server');

function loadSource(file, imports = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  new Function('require', 'exports', code)(name => imports[name] ?? require(name), exports);
  return exports;
}

const utils = loadSource('src/lib/utils.ts');
const excel = loadSource('src/lib/visitor-excel.ts', { '@/lib/utils': utils });
const exportedAt = new Date('2026-11-28T03:00:00Z');

function database(records, cap = 127, addDuringRead = false) {
  const state = { reads: 0 };
  const rows = [...records].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
  return { state, from(table) {
    assert.equal(table, 'visitor_form_submissions');
    let cursor;
    let type;
    let limit = 500;
    const execute = async () => {
      state.reads++;
      let selected = rows.filter(row => (!type || row.visitor_type === type) && (!cursor || row.created_at < cursor.created_at || (row.created_at === cursor.created_at && row.id < cursor.id)));
      const count = selected.length;
      selected = selected.slice(0, Math.min(cap, limit));
      if (addDuringRead && state.reads === 1) rows.unshift({ ...records[0], id: 'ffffffff-ffff-4fff-8fff-ffffffffffff', created_at: '2026-11-29T00:00:00.000Z', full_name: 'New visitor after export started' });
      return { data: selected, count, error: null, status: 200 };
    };
    const query = {
      select: () => query, order: () => query,
      eq: (key, value) => { assert.equal(key, 'visitor_type'); type = value; return query; },
      limit: value => { limit = value; return query; },
      or: value => {
        const match = value.match(/^created_at\.lt\.(.+),and\(created_at\.eq\.(.+),id\.lt\.([a-f0-9-]+)\)$/);
        assert(match);
        assert.equal(match[1], match[2]);
        cursor = { created_at: match[1], id: match[3] };
        return query;
      },
      returns: execute,
      range: () => { limit = 20; return execute(); },
    };
    return query;
  } };
}

const fixture = Array.from({ length: 1205 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
  visitor_type: index % 2 ? 'booth' : 'umum',
  full_name: index === 0 ? '=1+1' : index === 2 ? '00123' : `Visitor ${index}`,
  brand_name: index % 2 ? `Brand & "${index}"` : null,
  product_name: index % 2 ? 'Produk baris pertama\n' + 'Produk panjang '.repeat(30) : null,
  consultation_topic: index % 2 ? 'Desain Kemasan' : null,
  domicile: index % 2 ? null : 'Bandung, Jawa Barat', age: index % 2 ? null : index % 121,
  whatsapp_url: index === 0 ? 'https://wa.me/628123456789' : null,
  catalog_url: index === 0 ? 'https://example.com/katalog?a=1&b=2' : null,
  created_at: index === 0 ? '2026-11-27T17:30:01.000Z' : '2026-11-28T01:02:03.000Z',
}));

test('exports every page once, preserves fields, Excel types and WIB across midnight', async () => {
  const db = database(fixture, 127, true);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await excel.exportVisitorWorkbook(db, exportedAt));
  assert.deepEqual(workbook.worksheets.map(sheet => sheet.name), ['Visitor Booth', 'Visitor Umum']);
  assert(db.state.reads > 3, 'must continue when the server returns fewer rows than requested');
  const names = [];
  for (const [type, name] of [['booth', 'Visitor Booth'], ['umum', 'Visitor Umum']]) {
    const sheet = workbook.getWorksheet(name);
    const expected = fixture.filter(row => row.visitor_type === type);
    assert.equal(sheet.rowCount, expected.length + 4);
    assert.equal(sheet.autoFilter, `A4:${type === 'booth' ? 'F' : 'E'}${expected.length + 4}`);
    assert.equal(sheet.columnCount, type === 'booth' ? 6 : 5);
    assert(!sheet.getRow(4).values.some(value => /Link PO|Katalog/.test(String(value))));
    assert.equal(sheet.views[0].ySplit, 4);
    assert.equal(sheet.getRow(4).font.bold, true);
    assert(sheet.getCell('A2').text.includes(`Total: ${expected.length} visitor`));
    for (let row = 5; row <= sheet.rowCount; row++) names.push(sheet.getCell(row, 2).value);
  }
  assert.equal(new Set(names).size, fixture.length);
  assert(!names.includes('New visitor after export started'));
  const booth = workbook.getWorksheet('Visitor Booth');
  assert.equal(booth.getCell('D5').value, fixture[1203].product_name);
  assert(booth.getRow(5).height > 30);
  assert(booth.getCell('F5').value instanceof Date);
  const umum = workbook.getWorksheet('Visitor Umum');
  const last = umum.rowCount;
  assert.equal(umum.getCell(last, 2).value, '=1+1');
  assert.equal(umum.getCell(last, 2).type, ExcelJS.ValueType.String);
  assert.equal(umum.getCell(last, 2).formula, undefined);
  assert.equal(umum.getCell(last, 4).value, 0);
  assert.equal(umum.getCell(last, 5).value.toISOString(), '2026-11-28T00:30:01.000Z');
  assert(umum.getCell(last, 5).numFmt.includes('WIB'));
  assert(names.includes('00123'));
});

test('an interrupted database read fails instead of returning an incomplete workbook', async () => {
  const db = database(fixture);
  let calls = 0;
  const from = db.from.bind(db);
  db.from = table => {
    const query = from(table);
    const read = query.returns;
    query.returns = () => ++calls === 2 ? Promise.resolve({ data: null, error: new Error('Database read failed') }) : read();
    return query;
  };
  await assert.rejects(excel.exportVisitorWorkbook(db, exportedAt), /Database read failed/);
});

test('empty export contains both headers and no invented visitor rows', async () => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await excel.exportVisitorWorkbook(database([]), exportedAt));
  for (const sheet of workbook.worksheets) {
    assert.equal(sheet.rowCount, 4);
    assert(sheet.getCell('A2').text.includes('Total: 0 visitor'));
    assert.equal(sheet.getCell('B4').value, 'Nama');
  }
});

test('existing admin route protects Excel and retains JSON pagination', async () => {
  let authorized = false;
  let databaseCalls = 0;
  const db = database(fixture);
  const route = loadSource('src/app/api/admin/visitor-forms/route.ts', {
    '@/lib/supabase/server': { hasAdminSession: async () => authorized, createAdminClient: requireService => { assert.equal(requireService, true); databaseCalls++; return db; } },
    '@/lib/visitor-excel': excel,
  });
  const request = query => new NextRequest('https://local/api/admin/visitor-forms?' + query);
  assert.equal((await route.GET(request('export=xlsx'))).status, 401);
  assert.equal(databaseCalls, 0);
  authorized = true;
  assert.equal((await route.GET(request('type=invalid'))).status, 400);
  const listing = await route.GET(request('type=umum&page=0'));
  assert.equal(listing.status, 200);
  assert.equal((await listing.json()).data.length, 20);
  const response = await route.GET(request('export=xlsx'));
  assert.equal(response.status, 200);
  assert(response.headers.get('content-type').includes('spreadsheetml.sheet'));
  assert(response.headers.get('content-disposition').includes('.xlsx'));
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(await response.arrayBuffer()));
  assert.equal(workbook.worksheets.length, 2);
});
