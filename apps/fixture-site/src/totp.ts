import { verifySync } from 'otplib';

/** Accepts the current 30s code plus 30s of clock drift either side, like most real sites. */
export function verifyTotp(secret: string, token: string, epochSeconds?: number): boolean {
  const cleaned = token.replace(/\s/g, '');
  if (!/^\d{6}$/.test(cleaned)) return false;
  return verifySync({
    secret,
    token: cleaned,
    epochTolerance: 30,
    ...(epochSeconds === undefined ? {} : { epoch: epochSeconds }),
  }).valid;
}
