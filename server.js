const express = require('express');
const session = require('express-session');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// In-memory users array seeded from JSON (no DB — new registrations persist until server restart)
const users = [...require('./data/users.json')];
const products = require('./data/products.json');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
  secret: process.env.SESSION_SECRET || 'raider-test-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {} // session cookie — expires when the browser/tab closes
}));

// Make user session and cart available to all views
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  if (!req.session.cart) req.session.cart = [];
  res.locals.cart = req.session.cart;
  next();
});

// Home page
app.get('/', (req, res) => {
  const category = req.query.category;
  if (category) {
    const filtered = products.filter(p => p.category === category);
    return res.render('home', { products: filtered, category });
  }
  res.render('home', { products, category: null });
});

// Login page — matches automationteststore.com route
app.get('/index.php', (req, res) => {
  const rt = req.query.rt;

  if (rt === 'account/login') {
    if (req.session.user) {
      return res.redirect('/index.php?rt=account/account');
    }
    return res.render('login', { error: null });
  }

  if (rt === 'account/create') {
    if (req.session.user) {
      return res.redirect('/index.php?rt=account/account');
    }
    return res.render('register', { error: null, success: null });
  }

  if (rt === 'account/account') {
    if (!req.session.user) {
      return res.redirect('/index.php?rt=account/login');
    }
    return res.render('account');
  }

  if (rt === 'account/logout') {
    req.session.destroy();
    return res.redirect('/');
  }

  res.redirect('/');
});

// Login POST handler
app.post('/index.php', (req, res) => {
  const rt = req.query.rt;
  const body = req.body || {};

  // Registration handler
  if (rt === 'account/create') {
    const { firstname, lastname, loginname, password, password_confirm } = body;

    if (!firstname || !lastname || !loginname || !password) {
      return res.render('register', { error: 'All fields are required.', success: null });
    }

    if (password !== password_confirm) {
      return res.render('register', { error: 'Passwords do not match.', success: null });
    }

    if (users.find(u => u.username === loginname)) {
      return res.render('register', { error: 'This login name is already taken.', success: null });
    }

    const newUser = { username: loginname, password, name: `${firstname} ${lastname}` };
    users.push(newUser);

    // Auto-login after registration
    req.session.user = { username: newUser.username, name: newUser.name };
    return res.redirect('/index.php?rt=account/account');
  }

  // Login handler
  const loginname = body.loginname;
  const password = body.password;
  const user = users.find(u => u.username === loginname && u.password === password);

  if (user) {
    req.session.user = { username: user.username, name: user.name };
    return res.redirect('/index.php?rt=account/account');
  }

  res.render('login', { error: 'Error: Incorrect login or password provided.' });
});

// Product detail page
app.get('/product/:id', (req, res) => {
  const product = products.find(p => p.id === parseInt(req.params.id));
  if (!product) {
    return res.status(404).render('404');
  }
  res.render('product', { product });
});

// Add to cart
app.post('/cart/add', (req, res) => {
  const body = req.body || {};
  const productId = parseInt(body.product_id);
  const quantity = parseInt(body.quantity) || 1;
  const product = products.find(p => p.id === productId);

  if (!product) {
    return res.status(404).render('404');
  }

  const existing = req.session.cart.find(item => item.id === productId);
  if (existing) {
    existing.quantity += quantity;
  } else {
    req.session.cart.push({ id: product.id, name: product.name, price: product.price, quantity });
  }

  // Only back to a page of the shop: one slash, and no second slash or backslash, which lead to another site
  const from = typeof body.from === 'string' && /^\/(?![/\\])/.test(body.from) ? body.from : '/';
  res.redirect(from);
});

// Remove from cart
app.post('/cart/remove', (req, res) => {
  const body = req.body || {};
  const productId = parseInt(body.product_id);
  req.session.cart = req.session.cart.filter(item => item.id !== productId);
  res.redirect('/cart');
});

// Cart page
app.get('/cart', (req, res) => {
  res.render('cart');
});

// 404 catch-all — must be last
app.use((req, res) => {
  res.status(404).render('404');
});

// Tests load this file and pick a free port themselves
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Raider Test Site running on http://localhost:${PORT}`);
  });
}

module.exports = app;
