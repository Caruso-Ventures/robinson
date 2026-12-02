// Tiny HTML helpers. Everything user-supplied goes through `esc`.

export function esc(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export interface PageOptions {
  title: string;
  description?: string;
  body: string;
  signedInAs?: string | undefined;
  cartCount?: number;
}

const NAV_LINKS: Array<[href: string, label: string]> = [
  ['/', 'Home'],
  ['/about', 'About'],
  ['/resources', 'Resources'],
  ['/shop', 'Shop'],
  ['/contact', 'Contact'],
];

export function page(opts: PageOptions): string {
  const nav = NAV_LINKS.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('');
  const account = opts.signedInAs
    ? `<a href="/account">Account (${esc(opts.signedInAs)})</a>`
    : `<a href="/login">Log in</a> <a href="/signup">Sign up</a>`;
  const cart = `<a href="/cart">Cart (${opts.cartCount ?? 0})</a>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(opts.title)} · Fixture Co.</title>
  <meta name="description" content="${esc(opts.description ?? '')}">
  <meta property="og:title" content="${esc(opts.title)}">
  <meta property="og:description" content="${esc(opts.description ?? '')}">
  <link rel="icon" href="/assets/logo.svg">
  <link rel="stylesheet" href="/assets/site.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="/"><img src="/assets/logo.svg" alt="Fixture Co. logo" width="32" height="32"> Fixture Co.</a>
    <nav aria-label="Main"><ul>${nav}</ul></nav>
    <div class="account">${account} ${cart}</div>
  </header>
  <main id="main">
${opts.body}
  </main>
  <footer class="site-footer">
    <p>Fixture Co. is a local test site for Robinson. Nothing here is real.</p>
    <nav aria-label="Footer"><a href="/privacy">Privacy</a> · <a href="/resources">Resources</a></nav>
  </footer>
</body>
</html>`;
}

/** Renders form errors with `role="alert"` so assertions can target them by role. */
export function errorList(errors: string[]): string {
  if (errors.length === 0) return '';
  return `<div role="alert" class="errors"><ul>${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
}
