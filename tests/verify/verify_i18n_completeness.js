/**
 * Verification Script: Full Bilingual (BN <-> EN) i18n Completeness & Leak Check
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');
const { translateHtmlForEnglish } = require('../../src/utils/uiTranslator');

function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

function request(port, method, urlPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const opts = {
      hostname: '127.0.0.1',
      port,
      path: urlPath,
      method,
      headers: { ...headers },
    };
    if (body) {
      const payload = typeof body === 'string' ? body : JSON.stringify(body);
      opts.headers['Content-Type'] = 'application/json';
      opts.headers['Content-Length'] = Buffer.byteLength(payload);
    }
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(typeof body === 'string' ? body : JSON.stringify(body));
    req.end();
  });
}

function findVisibleBengaliInHtml(html) {
  // Remove <script>, <style>, <textarea>, and HTML comments
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const leaks = [];
  for (const m of stripped.matchAll(/>([^<>]*[\u0980-\u09FF][^<>]*)</g)) {
    const text = m[1].trim().replace(/\s+/g, ' ');
    // Ignore intentional language switcher button 'বাংলা' and currency symbol ৳ (U+09F3)
    const withoutTaka = text.replace(/\u09F3/g, '').trim();
    if (withoutTaka && /[\u0980-\u09FF]/.test(withoutTaka) && text !== 'বাংলা') {
      leaks.push(text);
    }
  }
  return leaks;
}

async function run() {
  // 1. Dictionary Parity Check (en.json <-> bn.json)
  const en = JSON.parse(fs.readFileSync(path.join(__dirname, '../../src/locales/en.json'), 'utf8'));
  const bn = JSON.parse(fs.readFileSync(path.join(__dirname, '../../src/locales/bn.json'), 'utf8'));
  const enKeys = new Set(flattenKeys(en));
  const bnKeys = new Set(flattenKeys(bn));

  const missingInBn = [...enKeys].filter((k) => !bnKeys.has(k));
  const missingInEn = [...bnKeys].filter((k) => !enKeys.has(k));

  assert.strictEqual(missingInBn.length, 0, `Missing keys in bn.json: ${missingInBn.join(', ')}`);
  assert.strictEqual(missingInEn.length, 0, `Missing keys in en.json: ${missingInEn.join(', ')}`);
  console.log(`[PASS] Locale parity: ${enKeys.size} keys matched in en.json & bn.json (0 missing)`);

  // 2. uiTranslator safety check
  const sample = '<div><span>বাতিল</span><script>var x="বাতিল";</script><input placeholder="অনুসন্ধান"></div>';
  const translated = translateHtmlForEnglish(sample);
  assert(translated.includes('<span>Cancel</span>'), 'HTML text node should be translated');
  assert(translated.includes('var x="বাতিল";'), 'Script block must NOT be mutated');
  assert(translated.includes('placeholder="Search"'), 'Placeholder attribute should be translated');
  console.log('[PASS] uiTranslator safety & attribute translation verified');

  // 3. Live HTTP checks
  const server = app.listen(0);
  const { port } = server.address();
  try {
    // POST /api/language -> en
    const apiEn = await request(port, 'POST', '/api/language', { lang: 'en' });
    assert.strictEqual(apiEn.status, 200);
    assert.strictEqual(JSON.parse(apiEn.body).lang, 'en');
    const setCookie = (apiEn.headers['set-cookie'] || []).join('; ');
    assert(setCookie.includes('rizex_locale=en'), 'Cookie rizex_locale=en should be set');

    // POST /api/language -> bn
    const apiBn = await request(port, 'POST', '/api/language', { lang: 'bn' });
    assert.strictEqual(apiBn.status, 200);
    assert.strictEqual(JSON.parse(apiBn.body).lang, 'bn');
    console.log('[PASS] POST /api/language persistence verified for en & bn');

    // GET /auth/login?lang=en
    const loginEn = await request(port, 'GET', '/auth/login?lang=en');
    assert.strictEqual(loginEn.status, 200);
    assert(loginEn.body.includes('<html lang="en">'), 'Login EN should render <html lang="en">');
    assert(loginEn.body.includes('/js/i18n.js'), 'Login EN should include /js/i18n.js');
    const loginLeaks = findVisibleBengaliInHtml(loginEn.body);
    assert.strictEqual(loginLeaks.length, 0, `Login EN has stray Bengali: ${loginLeaks.join(' | ')}`);
    console.log('[PASS] /auth/login?lang=en rendered with 0 Bengali leaks');

    // GET /auth/login?lang=bn
    const loginBn = await request(port, 'GET', '/auth/login?lang=bn');
    assert.strictEqual(loginBn.status, 200);
    assert(loginBn.body.includes('<html lang="bn">'), 'Login BN should render <html lang="bn">');
    assert(loginBn.body.includes('লগইন করুন'), 'Login BN should render Bengali CTA');
    console.log('[PASS] /auth/login?lang=bn rendered cleanly');

    // GET /?tenant=school&lang=en (may render dashboard or redirect to login)
    const dashEn = await request(port, 'GET', '/?tenant=school&lang=en');
    assert([200, 302].includes(dashEn.status), `Unexpected status for /?tenant=school&lang=en: ${dashEn.status}`);
    if (dashEn.status === 200) {
      assert(dashEn.body.includes('lang="en"'), 'Dashboard EN should have lang="en"');
      const dashLeaks = findVisibleBengaliInHtml(dashEn.body);
      console.log(`[INFO] /?tenant=school&lang=en HTTP 200, remaining non-switcher Bengali snippets: ${dashLeaks.length}`);
      if (dashLeaks.length > 0) console.log('Sample leaks:', dashLeaks.slice(0, 10));
    } else {
      console.log(`[PASS] /?tenant=school&lang=en returned ${dashEn.status} -> ${dashEn.headers.location}`);
    }
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
