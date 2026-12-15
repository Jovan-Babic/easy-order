// Product code (šifra) in the catalog and the customer details sheet (komercijalista guide, odeljak "Podaci o kupcu").
// Run on a fresh backend + seed.py (see README).
const { open, shot, login } = require('./lib');
const seed = require('./seed.json');
const O = process.argv[2] || 'out/';

(async () => {
  const { browser, page } = await open();
  const wait = (ms = 700) => page.waitForTimeout(ms);
  await login(page, seed.operator, seed.password); await wait(1500);

  // Pick the customer, then search by product code.
  await page.getByTestId('customer-picker-button').click(); await wait();
  await shot(page, O + '30-lista-kupaca-info.png', [
    { sel: { testid: `customer-info-${seed.customers['Maxi Market d.o.o.']}` }, n: 1, badge: 'right' },
  ]);
  await page.getByTestId(`customer-option-${seed.customers['Maxi Market d.o.o.']}`).click(); await wait();
  await page.getByTestId('product-search-input').fill('1002'); await wait();
  await shot(page, O + '31-sifra-pretraga.png', [
    { sel: { testid: 'customer-info-button' }, n: 1, badge: 'right' },
    { sel: { testid: 'product-search-input' }, n: 2, pad: 14 },
    { sel: { testid: `product-sku-${seed.products.mleko}` }, n: 3 },
  ]);
  await page.getByTestId('customer-info-button').click(); await wait(900);
  await shot(page, O + '32-podaci-o-kupcu.png');
  await browser.close();
})();
