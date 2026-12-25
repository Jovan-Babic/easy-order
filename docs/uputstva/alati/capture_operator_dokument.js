// Sales rep guide: the document of an order (purchase order; after shipping the invoice). Any seeded throw-away backend.
const { open, shot, login } = require('./lib');
const seed = require('./seed.json');
const O = process.argv[2] || 'out/';
const API = 'http://localhost:8000/api';

(async () => {
  const token = (await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: seed.operator, password: seed.password }) })).json()).access_token;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const order = await (await fetch(API + '/orders', { method: 'POST', headers, body: JSON.stringify({
    customer_id: seed.customers['Delikates Sunce'],
    items: [{ product_id: seed.products.jogurt, ordered_qty: 24 }, { product_id: seed.products.gauda, ordered_qty: 2500 }],
  }) })).json();
  const invoiced = (await (await fetch(API + '/orders', { headers })).json()).find((o) => o.invoice_id);
  const { browser, page } = await open();
  await login(page, seed.operator, seed.password); await page.waitForTimeout(2000);
  const go = async (id) => { await page.goto('http://localhost:8099/invoice?id=' + id, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500); };
  await go(order.id);
  await shot(page, O + '13-faktura.png', [
    { sel: { testid: 'send-email-button' }, n: 1 }, { sel: { testid: 'export-pdf-button' }, n: 2, badge: 'right' },
    { sel: { testid: 'copy-invoice-button' }, n: 3 },
  ]);
  await page.mouse.move(195, 400); await page.mouse.wheel(0, 3000); await page.waitForTimeout(700);
  await shot(page, O + '14-faktura-ukupno.png', [{ sel: { testid: 'invoice-totals' }, n: 1 }]);
  if (invoiced) {
    await go(invoiced.id);
    await shot(page, O + '38-izdata-faktura.png', [{ sel: { testid: 'document-invoice' }, n: 1, pad: 2 }, { sel: { testid: 'document-order' }, n: 2, pad: 2, badge: 'right' }]);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
