const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const products = require('../../data/products.json');
const { startShop } = require('../support/shop');

/** @type {Awaited<ReturnType<typeof startShop>>} */
let shop;
before(async () => { shop = await startShop(); });
after(() => shop.close());

const [first, second] = products;

test('the cart starts empty', async () => {
  assert.match((await shop.visitor().get('/cart')).html, /Your cart is empty/);
});

test('adding returns to where the visitor was, and home without that', async () => {
  const visitor = shop.visitor();
  assert.equal((await visitor.post('/cart/add', { product_id: '1', from: '/product/1' })).location, '/product/1');
  assert.equal((await visitor.post('/cart/add', { product_id: '1' })).location, '/');
});

test('the cart adds up products and quantities', async () => {
  const visitor = shop.visitor();
  await visitor.post('/cart/add', { product_id: String(first.id), quantity: '2' });
  await visitor.post('/cart/add', { product_id: String(first.id) });
  await visitor.post('/cart/add', { product_id: String(second.id), quantity: '1' });
  const { html } = await visitor.get('/cart');
  assert.match(html, /Cart: 4 item\(s\)/);
  assert.equal(html.match(/class="cart-item-name"/g)?.length, 2);
  assert.ok(html.includes(`<span class="total-price">$${(first.price * 3 + second.price).toFixed(2)}</span>`));
});

test('removing a product leaves the others', async () => {
  const visitor = shop.visitor();
  await visitor.post('/cart/add', { product_id: String(first.id) });
  await visitor.post('/cart/add', { product_id: String(second.id) });
  assert.equal((await visitor.post('/cart/remove', { product_id: String(first.id) })).location, '/cart');
  const { html } = await visitor.get('/cart');
  assert.ok(!html.includes(first.name) && html.includes(second.name));
});

test('a product that does not exist cannot be added', async () => {
  const visitor = shop.visitor();
  assert.equal((await visitor.post('/cart/add', { product_id: '999' })).status, 404);
  assert.equal((await visitor.request('/cart/add', { method: 'POST' })).status, 404);
  assert.match((await visitor.get('/cart')).html, /Your cart is empty/);
});

test('removing without a product changes nothing', async () => {
  const visitor = shop.visitor();
  await visitor.post('/cart/add', { product_id: '1' });
  assert.equal((await visitor.request('/cart/remove', { method: 'POST' })).location, '/cart');
  assert.match((await visitor.get('/')).html, /Cart: 1 item\(s\)/);
});
