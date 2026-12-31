const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const products = require('../../data/products.json');
const { startShop } = require('../support/shop');

/** @type {Awaited<ReturnType<typeof startShop>>} */
let shop;
before(async () => { shop = await startShop(); });
after(() => shop.close());

/** @param {string} html */
const names = (html) => [...html.matchAll(/class="product-name">([^<]*)</g)].map(([, name]) => name);

test('the home page lists every product', async () => {
  const { status, html } = await shop.visitor().get('/');
  assert.equal(status, 200);
  assert.deepEqual(names(html), products.map(({ name }) => name));
  assert.match(html, /<h1 class="page-title">Featured Products<\/h1>/);
});

test('a category only lists its own products, under its name', async () => {
  const { html } = await shop.visitor().get('/?category=Makeup');
  const makeup = products.filter(({ category }) => category === 'Makeup').map(({ name }) => name);
  assert.ok(makeup.length);
  assert.deepEqual(names(html), makeup);
  assert.match(html, /<h1 class="page-title">Makeup<\/h1>/);
});

test('every product has a page, and its picture loads', async () => {
  for (const { id, name, price, image } of products) {
    const { status, html } = await shop.visitor().get(`/product/${id}`);
    assert.equal(status, 200);
    assert.ok(html.includes(name) && html.includes(`$${price.toFixed(2)}`), name);
    assert.equal((await shop.visitor().get(`/images/${image}`)).status, 200, image);
  }
});

test('a product or page that does not exist is a 404', async () => {
  for (const path of ['/product/999', '/product/abc', '/nothing']) {
    const { status, html } = await shop.visitor().get(path);
    assert.equal(status, 404, path);
    assert.match(html, /404 - Page Not Found/);
  }
});
