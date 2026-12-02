import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRODUCTS, RESOURCES, formatPrice, pickTestimonial } from './content.js';
import { esc, errorList, page } from './html.js';
import type { Mailer } from './mailer.js';
import { charge } from './payments.js';
import { type Store, checkPassword, newId } from './store.js';
import { verifyTotp } from './totp.js';

export interface AppOptions {
  store: Store;
  mailer: Mailer;
  /** Absolute base URL used in emailed links, e.g. http://127.0.0.1:4100 */
  baseUrl: string;
  now?: () => Date;
  random?: () => number;
}

const SESSION_COOKIE = 'fx_session';
const CART_COOKIE = 'fx_cart';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

function readCookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}

function field(req: Request, name: string): string {
  const value: unknown = (req.body as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' ? value.trim() : '';
}

export function createApp(opts: AppOptions) {
  const { store, mailer, baseUrl } = opts;
  const now = opts.now ?? (() => new Date());
  const random = opts.random ?? Math.random;

  const app = express();
  app.disable('x-powered-by');
  app.use(express.urlencoded({ extended: false }));
  app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets')));

  // ---- session helpers ----------------------------------------------------
  const sessionOf = (req: Request) => {
    const token = readCookies(req)[SESSION_COOKIE];
    const session = token ? store.sessions.get(token) : undefined;
    return token && session ? { token, session } : undefined;
  };
  const currentUser = (req: Request) => {
    const s = sessionOf(req);
    if (!s || s.session.awaitingTotp) return undefined;
    return store.users.get(s.session.userId);
  };
  const cartIdOf = (req: Request) => readCookies(req)[CART_COOKIE];

  const render = (
    req: Request,
    res: Response,
    title: string,
    body: string,
    opts2: { description?: string; status?: number } = {},
  ) => {
    res
      .status(opts2.status ?? 200)
      .type('html')
      .send(
        page({
          title,
          body,
          description: opts2.description ?? `${title} at Fixture Co.`,
          signedInAs: currentUser(req)?.email,
          cartCount: store.cartCount(cartIdOf(req)),
        }),
      );
  };

  const cookieOpts = { httpOnly: true, sameSite: 'lax' as const, path: '/' };

  // ---- content pages --------------------------------------------------------
  app.get('/', (req, res) => {
    const t = pickTestimonial(random);
    const today = now().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    });
    render(
      req,
      res,
      'Home',
      `
    <section class="hero">
      <h1>Widgets, sprockets and gizmos</h1>
      <p>Fixture Co. sells imaginary hardware to imaginary customers.</p>
      <img src="/assets/hero.png" alt="Rows of colorful widgets on a shelf" width="1200" height="600">
      <p><a class="button" href="/shop">Browse the shop</a></p>
    </section>
    <section>
      <h2>Today</h2>
      <p data-testid="today">Today is ${esc(today)}.</p>
    </section>
    <section class="testimonial" data-testid="testimonial" aria-label="Testimonial">
      <h2>What customers say</h2>
      <blockquote><p>${esc(t.quote)}</p><footer>${esc(t.author)}</footer></blockquote>
    </section>`,
      { description: 'Fixture Co. sells imaginary widgets, sprockets and gizmos.' },
    );
  });

  app.get('/about', (req, res) => {
    render(
      req,
      res,
      'About',
      `
    <h1>About Fixture Co.</h1>
    <p>We were founded in a test suite and have never shipped a real product.</p>
    <img src="/assets/team.png" alt="The Fixture Co. team, all placeholder shapes" width="600" height="400">
    <h2>Our values</h2>
    <ul><li>Determinism</li><li>Isolation</li><li>Fast feedback</li></ul>`,
    );
  });

  app.get('/resources', (req, res) => {
    const items = RESOURCES.map((r) => `<li><a href="${r.href}">${esc(r.label)}</a></li>`).join('');
    render(req, res, 'Resources', `<h1>Resources</h1><ul>${items}</ul>`);
  });

  app.get('/privacy', (req, res) => {
    render(
      req,
      res,
      'Privacy',
      `<h1>Privacy</h1><p>This site keeps everything in memory and forgets it on restart.</p>`,
    );
  });

  // ---- contact form ---------------------------------------------------------
  const contactForm = (values: Record<string, string>, errors: string[]) => `
    <h1>Contact us</h1>
    ${errorList(errors)}
    <form method="post" action="/contact" novalidate>
      <label for="name">Name</label>
      <input id="name" name="name" autocomplete="name" value="${esc(values.name)}">
      <label for="email">Email</label>
      <input id="email" name="email" type="email" autocomplete="email" value="${esc(values.email)}">
      <label for="message">Message</label>
      <textarea id="message" name="message" rows="5">${esc(values.message)}</textarea>
      <button type="submit">Send message</button>
    </form>`;

  app.get('/contact', (req, res) => render(req, res, 'Contact', contactForm({}, [])));

  app.post('/contact', (req, res) => {
    const values = {
      name: field(req, 'name'),
      email: field(req, 'email'),
      message: field(req, 'message'),
    };
    const errors: string[] = [];
    if (!values.name) errors.push('Please enter your name.');
    if (!EMAIL_RE.test(values.email)) errors.push('Please enter a valid email address.');
    if (values.message.length < 10) errors.push('Your message must be at least 10 characters.');
    if (errors.length)
      return render(req, res, 'Contact', contactForm(values, errors), { status: 422 });
    store.contacts.push({ id: newId(), ...values, createdAt: now() });
    res.redirect(303, '/contact/thanks');
  });

  app.get('/contact/thanks', (req, res) => {
    render(
      req,
      res,
      'Thanks',
      `<h1>Thanks for your message</h1><p>We'll get back to you soon.</p>`,
    );
  });

  // ---- signup with email verification ---------------------------------------
  const signupForm = (values: Record<string, string>, errors: string[]) => `
    <h1>Create an account</h1>
    ${errorList(errors)}
    <form method="post" action="/signup" novalidate>
      <label for="name">Name</label>
      <input id="name" name="name" autocomplete="name" value="${esc(values.name)}">
      <label for="email">Email</label>
      <input id="email" name="email" type="email" autocomplete="email" value="${esc(values.email)}">
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="new-password">
      <button type="submit">Sign up</button>
    </form>`;

  app.get('/signup', (req, res) => render(req, res, 'Sign up', signupForm({}, [])));

  app.post('/signup', async (req, res) => {
    const values = { name: field(req, 'name'), email: field(req, 'email') };
    const password = field(req, 'password');
    const errors: string[] = [];
    if (!values.name) errors.push('Please enter your name.');
    if (!EMAIL_RE.test(values.email)) errors.push('Please enter a valid email address.');
    else if (store.findUserByEmail(values.email))
      errors.push('An account with that email already exists.');
    if (password.length < 8) errors.push('Your password must be at least 8 characters.');
    if (errors.length)
      return render(req, res, 'Sign up', signupForm(values, errors), { status: 422 });

    const user = store.createUser({ ...values, password, verified: false });
    const token = store.createVerificationToken(user.id);
    const link = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;
    await mailer.send({
      to: user.email,
      subject: 'Verify your Fixture Co. email',
      text: `Hi ${user.name},\n\nConfirm your email by opening this link:\n${link}\n`,
      html: `<p>Hi ${esc(user.name)},</p><p><a href="${esc(link)}">Verify my email</a></p>`,
    });
    res.redirect(303, '/signup/check-email');
  });

  app.get('/signup/check-email', (req, res) => {
    render(
      req,
      res,
      'Check your email',
      `<h1>Check your email</h1><p>We sent you a verification link.</p>`,
    );
  });

  app.get('/verify-email', (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const user = store.consumeVerificationToken(token);
    if (!user) {
      return render(
        req,
        res,
        'Link expired',
        `<h1>That link is invalid or has expired</h1><p><a href="/signup">Sign up again</a></p>`,
        { status: 400 },
      );
    }
    render(req, res, 'Email verified', `<h1>Email verified</h1><p><a href="/login">Log in</a></p>`);
  });

  // ---- login with optional TOTP ---------------------------------------------
  const loginForm = (email: string, errors: string[]) => `
    <h1>Log in</h1>
    ${errorList(errors)}
    <form method="post" action="/login" novalidate>
      <label for="email">Email</label>
      <input id="email" name="email" type="email" autocomplete="username" value="${esc(email)}">
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password">
      <button type="submit">Log in</button>
    </form>
    <p>No account? <a href="/signup">Sign up</a></p>`;

  app.get('/login', (req, res) => render(req, res, 'Log in', loginForm('', [])));

  app.post('/login', (req, res) => {
    const email = field(req, 'email');
    const user = store.findUserByEmail(email);
    if (!user || !checkPassword(field(req, 'password'), user.passwordHash)) {
      return render(req, res, 'Log in', loginForm(email, ['Incorrect email or password.']), {
        status: 401,
      });
    }
    if (!user.verified) {
      return render(
        req,
        res,
        'Log in',
        loginForm(email, ['Please verify your email before logging in.']),
        {
          status: 403,
        },
      );
    }
    const token = newId(24);
    store.sessions.set(token, { userId: user.id, awaitingTotp: Boolean(user.totpSecret) });
    res.cookie(SESSION_COOKIE, token, cookieOpts);
    res.redirect(303, user.totpSecret ? '/login/verify' : '/account');
  });

  const totpForm = (errors: string[]) => `
    <h1>Enter your authentication code</h1>
    ${errorList(errors)}
    <form method="post" action="/login/verify" novalidate>
      <label for="code">Authentication code</label>
      <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6">
      <button type="submit">Verify</button>
    </form>`;

  app.get('/login/verify', (req, res) => {
    if (!sessionOf(req)?.session.awaitingTotp) return res.redirect(303, '/login');
    render(req, res, 'Two-factor authentication', totpForm([]));
  });

  app.post('/login/verify', (req, res) => {
    const s = sessionOf(req);
    const user = s ? store.users.get(s.session.userId) : undefined;
    if (!s || !s.session.awaitingTotp || !user?.totpSecret) return res.redirect(303, '/login');
    if (!verifyTotp(user.totpSecret, field(req, 'code'), Math.floor(now().getTime() / 1000))) {
      return render(req, res, 'Two-factor authentication', totpForm(['That code is not valid.']), {
        status: 401,
      });
    }
    s.session.awaitingTotp = false;
    res.redirect(303, '/account');
  });

  app.get('/account', (req, res) => {
    const user = currentUser(req);
    if (!user) return res.redirect(303, '/login');
    render(
      req,
      res,
      'Your account',
      `
    <h1>Your account</h1>
    <p data-testid="signed-in-as">Signed in as ${esc(user.email)}</p>
    <form method="post" action="/logout"><button type="submit">Log out</button></form>`,
    );
  });

  app.post('/logout', (req, res) => {
    const s = sessionOf(req);
    if (s) store.sessions.delete(s.token);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.redirect(303, '/');
  });

  // ---- shop and fake checkout -----------------------------------------------
  app.get('/shop', (req, res) => {
    const cards = PRODUCTS.map(
      (p) => `
      <article class="product" aria-labelledby="product-${p.id}">
        <img src="${p.image}" alt="${esc(p.name)}" width="400" height="400">
        <h2 id="product-${p.id}">${esc(p.name)}</h2>
        <p>${esc(p.description)}</p>
        <p class="price">${formatPrice(p.priceCents)}</p>
        <form method="post" action="/cart/add">
          <input type="hidden" name="productId" value="${p.id}">
          <button type="submit" aria-label="Add ${esc(p.name)} to cart">Add to cart</button>
        </form>
      </article>`,
    ).join('');
    render(req, res, 'Shop', `<h1>Shop</h1><div class="products">${cards}</div>`);
  });

  app.post('/cart/add', (req, res) => {
    const productId = field(req, 'productId');
    if (!PRODUCTS.some((p) => p.id === productId)) return res.status(400).send('Unknown product');
    let cartId = cartIdOf(req);
    if (!cartId) {
      cartId = newId();
      res.cookie(CART_COOKIE, cartId, cookieOpts);
    }
    store.addToCart(cartId, productId);
    res.redirect(303, '/cart');
  });

  const cartLines = (cartId: string | undefined) => {
    const cart = cartId ? store.carts.get(cartId) : undefined;
    const lines = [...(cart ?? new Map<string, number>())].flatMap(([productId, quantity]) => {
      const product = PRODUCTS.find((p) => p.id === productId);
      return product ? [{ product, quantity }] : [];
    });
    const totalCents = lines.reduce((sum, l) => sum + l.product.priceCents * l.quantity, 0);
    return { lines, totalCents };
  };

  app.get('/cart', (req, res) => {
    const { lines, totalCents } = cartLines(cartIdOf(req));
    if (lines.length === 0) {
      return render(
        req,
        res,
        'Cart',
        `<h1>Your cart</h1><p>Your cart is empty. <a href="/shop">Go shopping</a></p>`,
      );
    }
    const rows = lines
      .map(
        (l) =>
          `<tr><td>${esc(l.product.name)}</td><td>${l.quantity}</td><td>${formatPrice(l.product.priceCents * l.quantity)}</td></tr>`,
      )
      .join('');
    render(
      req,
      res,
      'Cart',
      `
    <h1>Your cart</h1>
    <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead><tbody>${rows}</tbody></table>
    <p data-testid="cart-total">Total: ${formatPrice(totalCents)}</p>
    <p><a class="button" href="/checkout">Checkout</a></p>`,
    );
  });

  const checkoutForm = (values: Record<string, string>, totalCents: number, errors: string[]) => `
    <h1>Checkout</h1>
    <p class="notice">Test mode: no real payment is taken. Use card 4242 4242 4242 4242.</p>
    ${errorList(errors)}
    <p>Order total: ${formatPrice(totalCents)}</p>
    <form method="post" action="/checkout" novalidate>
      <label for="name">Name on card</label>
      <input id="name" name="name" autocomplete="cc-name" value="${esc(values.name)}">
      <label for="email">Email for receipt</label>
      <input id="email" name="email" type="email" autocomplete="email" value="${esc(values.email)}">
      <label for="card">Card number</label>
      <input id="card" name="card" inputmode="numeric" autocomplete="cc-number">
      <label for="expiry">Expiry (MM/YY)</label>
      <input id="expiry" name="expiry" autocomplete="cc-exp" value="${esc(values.expiry)}">
      <label for="cvc">CVC</label>
      <input id="cvc" name="cvc" inputmode="numeric" autocomplete="cc-csc">
      <button type="submit">Pay now</button>
    </form>`;

  app.get('/checkout', (req, res) => {
    const { lines, totalCents } = cartLines(cartIdOf(req));
    if (lines.length === 0) return res.redirect(303, '/cart');
    render(req, res, 'Checkout', checkoutForm({}, totalCents, []));
  });

  app.post('/checkout', async (req, res) => {
    const cartId = cartIdOf(req);
    const { lines, totalCents } = cartLines(cartId);
    if (!cartId || lines.length === 0) return res.redirect(303, '/cart');
    const values = {
      name: field(req, 'name'),
      email: field(req, 'email'),
      expiry: field(req, 'expiry'),
    };
    const card = field(req, 'card');
    const errors: string[] = [];
    if (!values.name) errors.push('Please enter the name on the card.');
    if (!EMAIL_RE.test(values.email)) errors.push('Please enter a valid email address.');
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(values.expiry))
      errors.push('Please enter the expiry as MM/YY.');
    if (!/^\d{3,4}$/.test(field(req, 'cvc'))) errors.push('Please enter the 3 or 4 digit CVC.');
    if (errors.length === 0) {
      const result = charge(card);
      if (!result.ok) errors.push(result.error);
    }
    if (errors.length) {
      return render(req, res, 'Checkout', checkoutForm(values, totalCents, errors), {
        status: 402,
      });
    }

    const order = {
      id: `ORD-${newId(6)}`,
      name: values.name,
      email: values.email,
      items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      totalCents,
      last4: card.replace(/\D/g, '').slice(-4),
      createdAt: now(),
    };
    store.orders.push(order);
    store.carts.delete(cartId);
    await mailer.send({
      to: order.email,
      subject: `Your Fixture Co. receipt ${order.id}`,
      text: `Thanks ${order.name}! Order ${order.id}, total ${formatPrice(order.totalCents)}.`,
    });
    res.redirect(303, `/checkout/confirmation/${order.id}`);
  });

  app.get('/checkout/confirmation/:orderId', (req, res) => {
    const order = store.orders.find((o) => o.id === req.params.orderId);
    if (!order) return render(req, res, 'Not found', '<h1>Order not found</h1>', { status: 404 });
    render(
      req,
      res,
      'Order confirmed',
      `
    <h1>Thank you for your order</h1>
    <p>Order number <strong data-testid="order-id">${esc(order.id)}</strong></p>
    <p>We charged ${formatPrice(order.totalCents)} to the card ending ${esc(order.last4)}.</p>`,
    );
  });

  // ---- fixture internals (local only) ---------------------------------------
  app.get('/__fixture/health', (_req, res) => {
    res.json({ ok: true, payments: 'test' });
  });
  app.get('/__fixture/state', (_req, res) => {
    res.json(store.summary());
  });

  app.use((req, res) => {
    render(req, res, 'Page not found', `<h1>Page not found</h1><p><a href="/">Go home</a></p>`, {
      status: 404,
    });
  });

  return app;
}
