// Fake card processing that mirrors Stripe's test card numbers.
// The fixture never moves money; it exists so `spends_money` tasks have something to hit.

export const TEST_CARDS = {
  success: '4242424242424242',
  declined: '4000000000000002',
} as const;

export type ChargeResult = { ok: true } | { ok: false; error: string };

export function luhnValid(cardNumber: string): boolean {
  return luhnValidDigits(cardNumber.replace(/\D/g, ''));
}

function luhnValidDigits(digits: string): boolean {
  if (digits.length < 12 || digits.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

export function charge(cardNumber: string): ChargeResult {
  const digits = cardNumber.replace(/\D/g, '');
  if (!luhnValidDigits(digits)) return { ok: false, error: 'That card number is not valid.' };
  if (digits === TEST_CARDS.declined) return { ok: false, error: 'Your card was declined.' };
  return { ok: true };
}
