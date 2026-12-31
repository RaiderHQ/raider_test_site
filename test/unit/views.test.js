// Each page's template alone, with data the server would give it
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { describe, test } = require('node:test');
const ejs = require('ejs');

const product = { id: 7, name: 'Soap & Co', price: 5, category: 'Men', description: 'Smells <b>nice</b>', image: 'soap.svg' };
const item = { id: 7, name: 'Soap & Co', price: 2.5, quantity: 3 };

/** @param {string} view @param {object} [data] @returns {Promise<string>} */
const render = (view, data) => ejs.renderFile(join(__dirname, '../../views', `${view}.ejs`), { user: null, cart: [], ...data });

describe('header', () => {
  test('a stranger can log in or register', async () => {
    const html = await render('404');
    assert.match(html, /<div id="customer_menu_top"/);
    assert.match(html, /class="welcome-msg">Login or register<\/a>/);
    assert.doesNotMatch(html, /Logout/);
  });

  test('a customer is greeted and can log out', async () => {
    const html = await render('404', { user: { name: 'Ada', username: 'ada' } });
    assert.match(html, /Welcome back Ada/);
    assert.match(html, /rt=account\/logout/);
    assert.doesNotMatch(html, /Login or register/);
  });

  test('the cart counts quantities, not products', async () => {
    assert.match(await render('404', { cart: [item, { ...item, id: 8, quantity: 1 }] }), /Cart: 4 item\(s\)/);
  });
});

describe('login and registration', () => {
  test('the login form keeps the ids and names that tests use', async () => {
    const html = await render('login', { error: null });
    for (const part of ['id="loginFrm_loginname" name="loginname"', 'id="loginFrm_password" name="password"', 'title="Login"', 'id="loginFrm"'])
      assert.ok(html.includes(part), part);
    assert.doesNotMatch(html, /alert-error/);
  });

  test('messages are shown', async () => {
    assert.match(await render('login', { error: 'Nope' }), /<div class="alert alert-error">Nope<\/div>/);
    assert.match(await render('register', { error: 'Nope', success: null }), /<div class="alert alert-error">Nope<\/div>/);
    assert.match(await render('register', { error: null, success: 'Done' }), /<div class="alert alert-success">Done<\/div>/);
  });

  test('the account shows who is logged in', async () => {
    const html = await render('account', { user: { name: 'Ada L', username: 'ada' } });
    assert.match(html, /<strong>Name:<\/strong> Ada L/);
    assert.match(html, /<strong>Username:<\/strong> ada/);
  });
});

describe('products', () => {
  test('the catalog escapes what it shows and can add to the cart', async () => {
    const html = await render('home', { products: [product], category: null });
    assert.match(html, /Featured Products/);
    assert.match(html, /<h3 class="product-name">Soap &amp; Co<\/h3>/);
    assert.match(html, /\$5\.00/);
    assert.match(html, /title="Add to Cart"/);
    assert.match(await render('home', { products: [], category: 'Men' }), /<h1 class="page-title">Men<\/h1>/);
  });

  test('a product page shows the product and returns to it', async () => {
    const html = await render('product', { product });
    assert.match(html, /Smells &lt;b&gt;nice/);
    assert.match(html, /name="from" value="\/product\/7"/);
    assert.match(html, /id="quantity" name="quantity" value="1"/);
  });
});

describe('cart', () => {
  test('an empty cart leads back to the shop', async () => {
    const html = await render('cart');
    assert.match(html, /Your cart is empty/);
    assert.doesNotMatch(html, /cart-table/);
  });

  test('each product has a subtotal, and there is a total', async () => {
    const html = await render('cart', { cart: [item, { ...item, id: 8, price: 1, quantity: 1 }] });
    assert.match(html, /<td class="cart-item-price">\$7\.50<\/td>/);
    assert.match(html, /<span class="total-price">\$8\.50<\/span>/);
    assert.equal(html.match(/title="Remove"/g)?.length, 2);
  });
});
