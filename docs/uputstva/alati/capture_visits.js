// Visits (module `visits`): the admin's portal page (routes on a calendar, zones) and the sales rep's
// "Obilazak" tab. Run on a freshly seeded throw-away backend (seed.py + seed_admin.py), with the portal
// on :3100 and the web build of the app on :8099 (serve.py). Makes its own zones and routes.
// node capture_visits.js <raw-admin>/ <raw-app>/
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const { open, shot, login, union } = require('./lib');
const seed = require('./seed.json');
const OA = process.argv[2] || 'out/';
const OM = process.argv[3] || OA;
const PORTAL = process.env.PORTAL || 'http://localhost:3100';
const API = 'http://localhost:8000/api';
const C = (name) => seed.customers[name];

async function api(path, opts = {}, token) {
  const r = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path}: ${r.status} ${JSON.stringify(body)}`);
  return body;
}
const post = (p, b, t) => api(p, { method: 'POST', body: JSON.stringify(b) }, t);
const put = (p, b, t) => api(p, { method: 'PUT', body: JSON.stringify(b) }, t);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const today = inDays(0);

(async () => {
  // --- data: the module, two zones, Marko's route (one shop left free for the "new route" screen)
  const sa = (await post('/auth/login', { email: seed.superadmin, password: seed.superadmin_password })).access_token;
  const clientId = (await api('/clients', {}, sa)).find((c) => c.name.startsWith('Veleprodaja Morava')).id;
  await put(`/subscriptions/${clientId}/seats`, { extra_modules: ['visits'] }, sa);
  const admin = (await post('/auth/login', { email: seed.admin, password: seed.password })).access_token;
  const marko = (await post('/auth/login', { email: seed.operator, password: seed.password })).access_token;
  const mm = await api('/auth/me', {}, marko);
  const centar = await post('/zones', { name: 'Beograd i Novi Sad' }, admin);
  const sumadija = await post('/zones', { name: 'Šumadija i Čačak' }, admin);
  await put(`/zones/${centar.id}/customers`, { add: [C('Maxi Market d.o.o.'), C('Delikates Sunce')] }, admin);
  await put(`/zones/${sumadija.id}/customers`, { add: [C('Market Lipa'), C('Prodavnica Kod Mike')] }, admin);
  await post('/visits/routes', { user_id: mm.id, date: today, items: [{ customer_id: C('Maxi Market d.o.o.'), per_month: 4 }, { customer_id: C('Delikates Sunce'), per_month: 2 }] }, admin);
  await post('/visits/routes', { user_id: mm.id, date: inDays(2), items: [{ customer_id: C('Market Lipa'), per_month: 4 }] }, admin);
  const plan = await api(`/visits/plan?from=${today}&to=${today}`, {}, marko);
  const maxi = plan.find((v) => v.customer_id === C('Maxi Market d.o.o.'));
  await post(`/visits/${encodeURIComponent(maxi.id)}/done`, { note: 'Dogovorena akcija za sledeću nedelju' }, marko);

  // --- portal
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5, locale: 'sr-RS' });
  const page = await ctx.newPage();
  const wait = (ms = 900) => page.waitForTimeout(ms);
  const hide = () => page.addStyleTag({ content: 'nextjs-portal{display:none !important}' });
  const clip = (h) => ({ x: 0, y: 0, width: 1280, height: h });
  await page.goto(PORTAL + '/login', { waitUntil: 'domcontentloaded', timeout: 90000 }); await wait(3000); await hide();
  await page.evaluate(() => localStorage.setItem('easy-order-admin-lang', 'sr'));
  await page.reload({ waitUntil: 'domcontentloaded' }); await wait(2500);
  await page.locator('input[type="email"]').fill(seed.admin);
  await page.locator('input[type="password"]').fill(seed.password);
  await page.locator('button[type="submit"]').click(); await wait(4000);

  await page.goto(PORTAL + '/visits', { waitUntil: 'domcontentloaded', timeout: 90000 }); await wait(3500); await hide();
  await page.getByTestId('visits-rep').selectOption({ label: 'Marko Petrović' }); await wait(1500);
  await page.getByTestId(`cal-${today}`).click(); await wait(600);
  await shot(page, OA + 'a24-obilasci-plan.png', [
    { sel: { testid: 'visits-rep' }, n: 1, pad: 4 },
    { sel: { testid: 'visits-create-route' }, n: 2, pad: 4, badge: 'right' },
    { sel: { testid: 'visits-month-summary' }, n: 3, pad: 4 },
    { sel: { testid: 'visits-calendar' }, n: 4, pad: 2 },
    { sel: { testid: 'visits-day' }, n: 5, pad: 2, badge: 'right' },
  ], clip(860));

  await page.getByTestId('visits-create-route').click(); await wait(800);
  await page.getByTestId('route-rep').selectOption({ label: 'Ivana Jovanović' });
  await page.getByTestId(`cal-${inDays(1)}`).nth(1).click(); await wait(400);
  await shot(page, OA + 'a25-nova-ruta-dan.png', [
    { sel: { testid: 'route-rep' }, n: 1, pad: 4, badge: 'right' },
    { sel: '[data-testid="route-dialog"] [data-testid="visits-calendar"]', n: 2, pad: 2, badge: 'right' },
    { sel: { testid: 'route-start' }, n: 3, pad: 4 },
  ], clip(900));
  await page.getByTestId('route-start').click(); await wait(600);
  await page.getByTestId(`route-pick-${C('Prodavnica Kod Mike')}`).check(); await wait(300);
  await shot(page, OA + 'a26-nova-ruta-kupci.png', [
    { sel: { testid: 'route-zone' }, n: 1, pad: 4 },
    { sel: '[data-testid="route-dialog"] ul', n: 2, pad: 2, badge: 'right' },
    { sel: `[data-testid="route-dialog"] li:has([data-testid="route-pick-${C('Prodavnica Kod Mike')}"]) select`, n: 3, pad: 4, badge: 'right' },
    { sel: { testid: 'route-save' }, n: 4, pad: 4 },
  ], clip(900));
  await page.keyboard.press('Escape');
  await page.mouse.click(5, 5); await wait(500);

  await page.getByTestId('visits-tab-zones').click(); await wait(800);
  await page.getByText('Beograd i Novi Sad', { exact: true }).click(); await wait(600);
  await shot(page, OA + 'a27-obilasci-zone.png', [
    { sel: { testid: 'zone-create' }, n: 1, pad: 4 },
    { sel: { text: 'Šumadija i Čačak', exact: true }, n: 2, pad: 12 },
    await union(page, [{ testid: 'zone-add-customers' }, { testid: 'zone-delete' }]).then((b) => ({ sel: b, n: 3, pad: 6, badge: 'right' })),
    { sel: { text: 'Izbaci iz zone', exact: true }, n: 4, pad: 6, badge: 'right' },
  ], clip(560));
  await browser.close();

  // --- app (sales rep)
  const { browser: b2, page: m } = await open();
  await login(m, seed.operator, seed.password); await m.waitForTimeout(1500);
  await m.getByText('Obilazak', { exact: true }).last().click(); await m.waitForTimeout(2000);
  await shot(m, OM + '33-obilazak-danas.png', [
    { sel: { testid: 'visits-mode-today' }, n: 1, pad: 2 },
    { sel: { text: 'Obiđeno 1 od 2', exact: false }, n: 2, pad: 4, badge: 'right' },
    { sel: '[data-testid^="visit-route"] >> nth=0', n: 3, pad: 2, badge: 'right' },
  ]);
  await m.getByTestId('visits-mode-week').click(); await m.waitForTimeout(900);
  await shot(m, OM + '34-obilazak-nedelja.png', [{ sel: { testid: 'visits-mode-week' }, n: 1, pad: 2 }]);
  await m.getByTestId('visits-mode-month').click(); await m.waitForTimeout(900);
  await m.getByTestId(`cal-${inDays(2)}`).click(); await m.waitForTimeout(600);
  await shot(m, OM + '35-obilazak-mesec.png', [
    { sel: { testid: 'visits-calendar' }, n: 1, pad: 2 },
    { sel: { text: 'Obiđeno 1', exact: false }, n: 2, pad: 4 },
  ]);
  await b2.close();
  console.log('ok visits');
})().catch((e) => { console.error(e); process.exit(1); });
