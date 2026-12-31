// HTML linters can't read EJS, so this checks the pages the server really sends.
// Old findings are in html-todo.json. Remove a line there once it is fixed
const { HtmlValidate } = require('html-validate');
/** @type {string[]} */
const todo = require('../html-todo.json');
const { startShop } = require('../test/support/shop');

const LOGIN = '/index.php?rt=account/login';

async function pages() {
  const shop = await startShop();
  const stranger = shop.visitor();
  const customer = shop.visitor();
  await customer.logIn();
  const emptyCart = await customer.get('/cart');
  await customer.post('/cart/add', { product_id: '1' });
  /** @type {[string, { html: string }][]} */
  const all = [
    ['home', await stranger.get('/')],
    ['home', await stranger.get('/?category=Makeup')],
    ['product', await stranger.get('/product/1')],
    ['404', await stranger.get('/nothing')],
    ['login', await stranger.get(LOGIN)],
    ['login', await stranger.logIn('testuser', 'wrong')],
    ['register', await stranger.get('/index.php?rt=account/create')],
    ['register', await stranger.post('/index.php?rt=account/create', {})],
    ['account', await customer.get('/index.php?rt=account/account')],
    ['cart', emptyCart],
    ['cart', await customer.get('/cart')],
  ];
  await shop.close();
  return all;
}

async function main() {
  const validator = new HtmlValidate({
    extends: ['html-validate:recommended'],
    // The empty space comes from EJS, which leaves the indentation of its own lines behind
    rules: { 'no-trailing-whitespace': 'off' },
  });
  const found = new Set();
  for (const [view, { html }] of await pages())
    for (const { messages } of (await validator.validateString(html)).results)
      for (const { ruleId, message, selector } of messages) {
        const [, shared] = /^html > (?:body > )?(head|header|footer)\b/.exec(selector ?? '') ?? [];
        const file = shared ? `partials/${shared === 'footer' ? 'footer' : 'header'}` : view;
        const finding = `views/${file}.ejs ${ruleId}`;
        if (!found.has(finding) && !todo.includes(finding)) console.log(`${finding}: ${message} (${selector})`);
        found.add(finding);
      }
  const fixed = todo.filter((finding) => !found.has(finding));
  for (const finding of fixed) console.log(`${finding}: fixed, so remove it from html-todo.json`);
  process.exitCode = fixed.length || [...found].some((finding) => !todo.includes(finding)) ? 1 : 0;
}

main();
