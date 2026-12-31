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

test('each page with an Add to Cart button brings the visitor back to it', async () => {
  const visitor = shop.visitor();
  const categories = [...new Set(products.map((product) => product.category))];
  const pages = ['/', ...categories.map((category) => `/?category=${encodeURIComponent(category)}`), `/product/${first.id}`];
  for (const page of pages) {
    const forms = [...(await visitor.get(page)).html.matchAll(/name="from" value="([^"]*)"/g)];
    assert.ok(forms.length, page);
    for (const [, from] of forms) assert.equal((await visitor.post('/cart/add', { product_id: '1', from })).location, page);
  }
});

test('any other page of the shop is a place to go back to as well', async () => {
  const visitor = shop.visitor();
  for (const from of ['/cart', '/index.php?rt=account/account', '/?category=Hair%20Care']) {
    assert.equal((await visitor.post('/cart/add', { product_id: '1', from })).location, from);
  }
});

test('an address outside the shop leads to the home page, and the product is still added', async () => {
  const outside = [
    'https://example.com', 'http://example.com/product/1', '//example.com', '/\\example.com', '\\\\example.com', '\\/example.com',
    '///example.com', 'https:example.com', ' //example.com', '\t//example.com', 'javascript:alert(1)', 'example.com', '',
  ];
  const visitor = shop.visitor();
  for (const from of outside) {
    assert.equal((await visitor.post('/cart/add', { product_id: '1', from })).location, '/', JSON.stringify(from));
  }
  assert.match((await visitor.get('/cart')).html, new RegExp(`Cart: ${outside.length} item`));
});

test('an address made to look like a page of the shop cannot leave it', async () => {
  const visitor = shop.visitor();
  for (const from of ['/\t/example.com', '/\n/example.com', '/ /example.com', '/%2F%2Fexample.com', '/.//example.com', '/..//example.com']) {
    const { status, location } = await visitor.post('/cart/add', { product_id: '1', from });
    assert.equal(status, 302);
    assert.equal(new URL(String(location), shop.url).origin, shop.url, JSON.stringify(from));
  }
});

test('more than one address, or one that is not text, leads to the home page', async () => {
  const visitor = shop.visitor();
  for (const body of ['from=%2Fcart&from=%2F%2Fexample.com', 'from[0]=%2F%2Fexample.com', 'from[a]=b']) {
    const response = await visitor.request('/cart/add', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `product_id=1&${body}`,
    });
    assert.equal(response.location, '/', body);
  }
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
