// Sales rep guide: one account working for several clients (the company choice screen and the company pill in the
// catalog). Run on a freshly seeded throw-away backend (seed.py) with the web build of the app on :8099 (serve.py).
// Makes a second client "Distribucija Sava" and adds Marko to it.
// node capture_vise_firmi.js <raw>/
const { open, shot, login, union } = require('./lib');
const seed = require('./seed.json');
const API = 'http://localhost:8000/api';
const O = process.argv[2] || 'out/';

async function api(path, opts = {}, token) {
  const r = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path}: ${r.status} ${JSON.stringify(body)}`);
  return body;
}
const post = (p, b, t) => api(p, { method: 'POST', body: JSON.stringify(b) }, t);

(async () => {
  const sa = (await post('/auth/login', { email: seed.superadmin, password: seed.superadmin_password })).access_token;
  const created = await post('/clients', { name: 'Distribucija Sava d.o.o.', admin_name: 'Petar Sava', admin_email: 'petar@sava-primer.rs' }, sa);
  const tmp = (await post('/auth/login', { email: 'petar@sava-primer.rs', password: created.temporary_password })).access_token;
  const admin2 = (await post('/auth/change-password', { current_password: created.temporary_password, new_password: seed.password }, tmp)).access_token;
  await post('/users', { email: seed.operator, name: 'Marko Petrović', role: 'operator' }, admin2);

  const { browser, page } = await open();
  const wait = (ms = 700) => page.waitForTimeout(ms);
  await login(page, seed.operator, seed.password); await wait(1500);
  await shot(page, O + '36-izbor-firme.png', [
    await union(page, ['[data-testid^="choose-client-"]:not([data-testid="choose-client-remember"]) >> nth=0', '[data-testid^="choose-client-"]:not([data-testid="choose-client-remember"]) >> nth=1']).then((b) => ({ sel: b, n: 1, pad: 6 })),
    { sel: { testid: 'choose-client-remember' }, n: 2, pad: 6 },
  ]);
  await page.getByText('Veleprodaja Morava', { exact: false }).first().click(); await wait(2500);
  await shot(page, O + '37-firma-u-katalogu.png', [{ sel: { testid: 'switch-client-button' }, n: 1, pad: 4 }], { x: 0, y: 0, width: 390, height: 420 });
  await browser.close();
  console.log('ok vise firmi');
})().catch((e) => { console.error(e); process.exit(1); });
