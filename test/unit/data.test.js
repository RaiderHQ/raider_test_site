const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const products = require('../../data/products.json');
const users = require('../../data/users.json');

test('every product has its own id, a price and a picture that exists', () => {
  assert.equal(new Set(products.map(({ id }) => id)).size, products.length);
  for (const { name, price, category, description, image } of products) {
    assert.ok(name && category && description, name);
    assert.ok(price > 0, name);
    assert.ok(existsSync(join(__dirname, '../../public/images', image)), image);
  }
});

test('the customers other Raider projects log in with are there', () => {
  assert.deepEqual(users, [
    { username: 'aguspe', password: '12341234', name: 'Agustin' },
    { username: 'testuser', password: 'test1234', name: 'Test User' },
  ]);
});
