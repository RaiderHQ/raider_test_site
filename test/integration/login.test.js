const assert = require('node:assert/strict');
const { after, before, describe, test } = require('node:test');
const { startShop } = require('../support/shop');

/** @type {Awaited<ReturnType<typeof startShop>>} */
let shop;
before(async () => { shop = await startShop(); });
after(() => shop.close());

const LOGIN = '/index.php?rt=account/login';
const CREATE = '/index.php?rt=account/create';
const ACCOUNT = '/index.php?rt=account/account';
const newCustomer = { firstname: 'Ada', lastname: 'Lovelace', loginname: 'ada', password: 'secret', password_confirm: 'secret' };

describe('login', () => {
  test('a known customer sees their account and their name', async () => {
    const visitor = shop.visitor();
    const answer = await visitor.logIn();
    assert.deepEqual([answer.status, answer.location], [302, ACCOUNT]);
    const { html } = await visitor.get(ACCOUNT);
    assert.match(html, /Welcome back Test User/);
    assert.match(html, /<strong>Username:<\/strong> testuser/);
  });

  test('a wrong password shows the error and does not log in', async () => {
    const visitor = shop.visitor();
    const answer = await visitor.logIn('testuser', 'wrong');
    assert.equal(answer.status, 200);
    assert.match(answer.html, /Error: Incorrect login or password provided\./);
    assert.match((await visitor.get('/')).html, /Login or register/);
  });

  test('a login without fields shows the error', async () => {
    const answer = await shop.visitor().request(LOGIN, { method: 'POST' });
    assert.equal(answer.status, 200);
    assert.match(answer.html, /Incorrect login or password/);
  });

  test('the account page asks a stranger to log in', async () => {
    assert.equal((await shop.visitor().get(ACCOUNT)).location, LOGIN);
  });

  test('the login and register pages send a customer to their account', async () => {
    const visitor = shop.visitor();
    await visitor.logIn();
    assert.equal((await visitor.get(LOGIN)).location, ACCOUNT);
    assert.equal((await visitor.get(CREATE)).location, ACCOUNT);
  });

  test('logout forgets the customer and the cart', async () => {
    const visitor = shop.visitor();
    await visitor.logIn();
    await visitor.post('/cart/add', { product_id: '1' });
    assert.equal((await visitor.get('/index.php?rt=account/logout')).location, '/');
    const { html } = await visitor.get('/');
    assert.match(html, /Login or register/);
    assert.match(html, /Cart: 0 item\(s\)/);
  });

  test('two visitors do not share a login', async () => {
    await shop.visitor().logIn();
    assert.match((await shop.visitor().get('/')).html, /Login or register/);
  });

  test('an unknown route goes home', async () => {
    assert.equal((await shop.visitor().get('/index.php?rt=nothing')).location, '/');
    assert.equal((await shop.visitor().get('/index.php')).location, '/');
  });
});

describe('registration', () => {
  test('a stranger gets the form', async () => {
    const { status, html } = await shop.visitor().get(CREATE);
    assert.equal(status, 200);
    assert.match(html, /<form id="AccountFrm"/);
  });

  test('a new customer is logged in, and can log in again', async () => {
    const visitor = shop.visitor();
    assert.equal((await visitor.post(CREATE, newCustomer)).location, ACCOUNT);
    assert.match((await visitor.get('/')).html, /Welcome back Ada Lovelace/);
    assert.equal((await shop.visitor().logIn('ada', 'secret')).location, ACCOUNT);
  });

  for (const [what, change, message] of /** @type {const} */ ([
    ['an empty field', { lastname: '' }, /All fields are required\./],
    ['different passwords', { password_confirm: 'other' }, /Passwords do not match\./],
    ['a login name that is taken', { loginname: 'testuser' }, /This login name is already taken\./],
  ]))
    test(`${what} is refused`, async () => {
      const visitor = shop.visitor();
      const answer = await visitor.post(CREATE, { ...newCustomer, loginname: 'grace', ...change });
      assert.equal(answer.status, 200);
      assert.match(answer.html, message);
      assert.match((await visitor.get('/')).html, /Login or register/);
    });
});
