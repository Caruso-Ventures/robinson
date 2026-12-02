// Pure unit tests: no server, no network, no browser.
import { generateSync } from 'otplib';
import { describe, expect, it } from 'vitest';
import { TESTIMONIALS, formatPrice, pickTestimonial } from './content.js';
import { errorList, esc, page } from './html.js';
import { TEST_CARDS, charge, luhnValid } from './payments.js';
import { SEED_USERS, Store, checkPassword, hashPassword } from './store.js';
import { verifyTotp } from './totp.js';

describe('html', () => {
  it('escapes user input', () => {
    expect(esc(`<script>"x"&'y'</script>`)).toBe(
      '&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;',
    );
  });

  it('renders title, meta description and a labelled main nav', () => {
    const html = page({ title: 'Home', description: 'Desc <b>', body: '<p>hi</p>' });
    expect(html).toContain('<title>Home · Fixture Co.</title>');
    expect(html).toContain('<meta name="description" content="Desc &lt;b&gt;">');
    expect(html).toContain('<nav aria-label="Main">');
  });

  it('renders errors as an alert, and nothing when there are none', () => {
    expect(errorList([])).toBe('');
    expect(errorList(['Bad'])).toContain('role="alert"');
  });
});

describe('content', () => {
  it('picks testimonials deterministically from the random source', () => {
    expect(pickTestimonial(() => 0)).toBe(TESTIMONIALS[0]);
    expect(pickTestimonial(() => 0.999)).toBe(TESTIMONIALS[TESTIMONIALS.length - 1]);
  });

  it('formats prices', () => {
    expect(formatPrice(1999)).toBe('$19.99');
  });
});

describe('payments', () => {
  it('validates card numbers with Luhn', () => {
    expect(luhnValid(TEST_CARDS.success)).toBe(true);
    expect(luhnValid('4242 4242 4242 4241')).toBe(false);
  });

  it('accepts the success card and declines the decline card', () => {
    expect(charge('4242 4242 4242 4242')).toEqual({ ok: true });
    expect(charge(TEST_CARDS.declined)).toEqual({ ok: false, error: 'Your card was declined.' });
    expect(charge('1234')).toMatchObject({ ok: false });
  });
});

describe('totp', () => {
  const secret = SEED_USERS.totp.totpSecret;
  const epoch = 1_800_000_000;

  it('accepts the current code and rejects others', () => {
    const code = generateSync({ secret, epoch });
    expect(verifyTotp(secret, code, epoch)).toBe(true);
    expect(verifyTotp(secret, code, epoch + 600)).toBe(false);
    expect(verifyTotp(secret, 'abc123', epoch)).toBe(false);
  });

  it('tolerates one 30s step of clock drift', () => {
    const code = generateSync({ secret, epoch });
    expect(verifyTotp(secret, code, epoch + 30)).toBe(true);
  });
});

describe('store', () => {
  it('hashes and checks passwords', () => {
    const hash = hashPassword('correct horse');
    expect(hash).not.toContain('correct horse');
    expect(checkPassword('correct horse', hash)).toBe(true);
    expect(checkPassword('wrong', hash)).toBe(false);
  });

  it('seeds the demo and TOTP users', () => {
    const store = new Store();
    expect(store.findUserByEmail('DEMO@fixture.test')?.verified).toBe(true);
    expect(store.findUserByEmail(SEED_USERS.totp.email)?.totpSecret).toBe(
      SEED_USERS.totp.totpSecret,
    );
  });

  it('verifies email with a single-use token', () => {
    const store = new Store({ seed: false });
    const user = store.createUser({
      name: 'N',
      email: 'n@x.test',
      password: 'pw123456',
      verified: false,
    });
    const token = store.createVerificationToken(user.id);
    expect(store.consumeVerificationToken(token)?.verified).toBe(true);
    expect(store.consumeVerificationToken(token)).toBeUndefined();
  });

  it('counts cart items', () => {
    const store = new Store({ seed: false });
    store.addToCart('c1', 'widget');
    store.addToCart('c1', 'widget');
    store.addToCart('c1', 'gizmo');
    expect(store.cartCount('c1')).toBe(3);
    expect(store.cartCount(undefined)).toBe(0);
  });
});
