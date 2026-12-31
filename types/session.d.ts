import 'express-session';

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
}

declare module 'express-session' {
  interface Session {
    // Set for every request by the server's own middleware
    cart: CartItem[];
    // The published types ask for a callback, but the store works without one
    destroy(): this;
  }

  interface SessionData {
    user: { username: string; name: string };
  }
}
