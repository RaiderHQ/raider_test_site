// A real server on a free port, and a visitor who keeps their cookie like a browser does
const { once } = require('node:events');

/** @returns {Promise<{ url: string, visitor: () => Visitor, close: () => Promise<void> }>} */
async function startShop() {
  const app = require('../../server');
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
  const url = `http://127.0.0.1:${port}`;
  return {
    url,
    visitor: () => new Visitor(url),
    close: async () => {
      server.closeAllConnections();
      server.close();
      await once(server, 'close');
    },
  };
}

class Visitor {
  /** @param {string} url */
  constructor(url) {
    this.url = url;
    this.cookie = '';
  }

  /** @param {string} path @param {RequestInit} [options] */
  async request(path, options = {}) {
    const response = await fetch(this.url + path, {
      redirect: 'manual', ...options, headers: { ...options.headers, cookie: this.cookie },
    });
    const [cookie] = response.headers.getSetCookie();
    if (cookie) this.cookie = cookie.split(';')[0];
    return { status: response.status, location: response.headers.get('location'), headers: response.headers, html: await response.text() };
  }

  /** @param {string} path */
  get(path) {
    return this.request(path);
  }

  /** @param {string} path @param {Record<string, string>} fields */
  post(path, fields) {
    return this.request(path, { method: 'POST', body: new URLSearchParams(fields) });
  }

  logIn(loginname = 'testuser', password = 'test1234') {
    return this.post('/index.php?rt=account/login', { loginname, password });
  }
}

module.exports = { startShop, Visitor };
