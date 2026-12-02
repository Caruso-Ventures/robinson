// In-memory state for the fixture site. It resets on restart, which is what a test fixture wants.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  verified: boolean;
  totpSecret?: string;
  createdAt: Date;
}

export interface Session {
  userId: string;
  /** True between a correct password and a correct TOTP code. */
  awaitingTotp: boolean;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: Date;
}

export interface Order {
  id: string;
  name: string;
  email: string;
  items: Array<{ productId: string; quantity: number }>;
  totalCents: number;
  last4: string;
  createdAt: Date;
}

/** Fixture accounts. Fake credentials for a local-only site; documented in the README. */
export const SEED_USERS = {
  demo: { email: 'demo@fixture.test', password: 'fixture-pass-123', name: 'Demo User' },
  totp: {
    email: 'totp@fixture.test',
    password: 'fixture-pass-123',
    name: 'TOTP User',
    // RFC 6238 test secret ("12345678901234567890"), base32-encoded.
    totpSecret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
  },
} as const;

export function newId(bytes = 12): string {
  return randomBytes(bytes).toString('base64url');
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function checkPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(expected, actual);
}

export class Store {
  users = new Map<string, User>();
  sessions = new Map<string, Session>();
  carts = new Map<string, Map<string, number>>();
  verificationTokens = new Map<string, string>(); // token -> userId
  contacts: ContactMessage[] = [];
  orders: Order[] = [];

  constructor({ seed = true }: { seed?: boolean } = {}) {
    if (!seed) return;
    this.createUser({ ...SEED_USERS.demo, verified: true });
    this.createUser({ ...SEED_USERS.totp, verified: true });
  }

  createUser(input: {
    name: string;
    email: string;
    password: string;
    verified: boolean;
    totpSecret?: string;
  }): User {
    const user: User = {
      id: newId(),
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: hashPassword(input.password),
      verified: input.verified,
      createdAt: new Date(),
      ...(input.totpSecret ? { totpSecret: input.totpSecret } : {}),
    };
    this.users.set(user.id, user);
    return user;
  }

  findUserByEmail(email: string): User | undefined {
    const wanted = email.trim().toLowerCase();
    for (const user of this.users.values()) if (user.email === wanted) return user;
    return undefined;
  }

  createVerificationToken(userId: string): string {
    const token = newId(24);
    this.verificationTokens.set(token, userId);
    return token;
  }

  /** Marks the user verified and consumes the token. Returns the user, or undefined if invalid. */
  consumeVerificationToken(token: string): User | undefined {
    const userId = this.verificationTokens.get(token);
    if (!userId) return undefined;
    this.verificationTokens.delete(token);
    const user = this.users.get(userId);
    if (user) user.verified = true;
    return user;
  }

  cartCount(cartId: string | undefined): number {
    if (!cartId) return 0;
    let count = 0;
    for (const qty of this.carts.get(cartId)?.values() ?? []) count += qty;
    return count;
  }

  addToCart(cartId: string, productId: string): void {
    const cart = this.carts.get(cartId) ?? new Map<string, number>();
    cart.set(productId, (cart.get(productId) ?? 0) + 1);
    this.carts.set(cartId, cart);
  }

  /** Counts only. Robinson uses this later to check cleanup; it never exposes row contents. */
  summary() {
    return {
      users: this.users.size,
      unverifiedUsers: [...this.users.values()].filter((u) => !u.verified).length,
      sessions: this.sessions.size,
      contacts: this.contacts.length,
      orders: this.orders.length,
    };
  }
}
