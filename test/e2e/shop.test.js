// The same ids, texts and titles that Ruby Raider's and Raider Desktop's own tests use
const { expect, test } = require('@playwright/test');
const products = require('../../data/products.json');

/** @param {import('@playwright/test').Page} page */
async function logIn(page, name = 'testuser', password = 'test1234') {
  await page.goto('/index.php?rt=account/login');
  await page.locator('#loginFrm_loginname').fill(name);
  await page.locator('#loginFrm_password').fill(password);
  await page.locator("//button[@title='Login']").click();
}

/** @type {string[]} */
let problems = [];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('response', (response) => { if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) problems.push(`${response.status()} ${response.url()}`); });
});
test.afterEach(() => expect(problems).toEqual([]));

test('a customer logs in, sees their account and logs out', async ({ page }) => {
  await logIn(page);
  await expect(page.locator('#customer_menu_top')).toContainText('Welcome back Test User');
  await expect(page.getByRole('heading', { name: 'My Account' })).toBeVisible();
  await page.getByRole('link', { name: 'Logout' }).click();
  await expect(page.locator('#customer_menu_top')).toHaveText('Login or register');
});

test('a wrong password shows the error', async ({ page }) => {
  await logIn(page, 'testuser', 'wrong');
  await expect(page.locator('.alert-error')).toHaveText('Error: Incorrect login or password provided.');
});

test('the browser asks for a login name before sending the form', async ({ page }) => {
  await page.goto('/index.php?rt=account/login');
  await page.locator("//button[@title='Login']").click();
  await expect(page.locator('#loginFrm_loginname:invalid')).toBeFocused();
});

test('a new customer registers and is logged in', async ({ page }) => {
  await page.goto('/index.php?rt=account/login');
  await page.getByRole('link', { name: 'Continue' }).click();
  await page.getByLabel('First Name').fill('Ada');
  await page.getByLabel('Last Name').fill('Lovelace');
  await page.getByLabel('Login Name').fill(`ada${Date.now()}`);
  await page.getByLabel('Password', { exact: true }).fill('secret');
  await page.getByLabel('Confirm Password').fill('secret');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#customer_menu_top')).toContainText('Welcome back Ada Lovelace');
});

test('a customer fills the cart, changes it and keeps it after logging in', async ({ page }) => {
  const [first, second] = products;
  await page.goto('/');
  await expect(page.locator('.product-card')).toHaveCount(products.length);
  await page.locator("//button[@title='Add to Cart']").first().click();
  await expect(page.locator('.cart-link')).toHaveText('Cart: 1 item(s)');

  await page.getByRole('link', { name: second.name }).click();
  await page.getByLabel('Qty:').fill('3');
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.locator('.cart-link')).toHaveText('Cart: 4 item(s)');

  await logIn(page);
  await page.locator('.cart-link').click();
  await expect(page.locator('.total-price')).toHaveText(`$${(first.price + 3 * second.price).toFixed(2)}`);

  await page.getByRole('row', { name: first.name }).getByRole('button', { name: 'Remove' }).click();
  await expect(page.locator('.total-price')).toHaveText(`$${(3 * second.price).toFixed(2)}`);
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
});

test('adding to the cart from a category keeps the customer in that category', async ({ page }) => {
  await page.goto('/?category=Hair%20Care');
  await page.locator("//button[@title='Add to Cart']").first().click();
  await expect(page.locator('.cart-link')).toHaveText('Cart: 1 item(s)');
  await expect(page).toHaveURL('/?category=Hair%20Care');
  await expect(page.getByRole('heading', { name: 'Hair Care' })).toBeVisible();
});

for (const address of ['https://example.com', '//example.com', '/\\example.com']) {
  test(`adding to the cart with ${address} in the form ends on the shop's home page`, async ({ page, baseURL }) => {
    // Nothing really leaves the machine, even while the shop still sends people away
    await page.route(/example\.com/, (route) => route.fulfill({ body: 'another site' }));
    await page.goto('/product/1');
    await page.locator('input[name="from"]').evaluate((input, value) => { /** @type {HTMLInputElement} */ (input).value = value; }, address);
    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    await expect(page.locator('.cart-link')).toHaveText('Cart: 1 item(s)');
  });
}

test('every link in the menu opens a category with products', async ({ page }) => {
  await page.goto('/');
  const links = page.locator('.nav-list a');
  for (let i = 0; i < await links.count(); i++) {
    await links.nth(i).click();
    await expect(page.locator('.product-card').first()).toBeVisible();
  }
});

test('the shop fits on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/product/1', '/cart', '/index.php?rt=account/login', '/index.php?rt=account/create']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
  }
});
