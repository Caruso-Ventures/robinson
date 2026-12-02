// Generates the fixture site's images and PDFs into public/assets.
// The outputs are committed; re-run only when you want to change them: `pnpm make-assets`.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
mkdirSync(OUT, { recursive: true });

type RGB = [number, number, number];

/** Diagonal gradient with a stripe pattern, so visual diffs have something to see. */
function png(file: string, width: number, height: number, from: RGB, to: RGB, stripe: number) {
  const img = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = (x / width + y / height) / 2;
      const band = Math.floor((x + y) / stripe) % 2 === 0 ? 1 : 0.88;
      const i = (width * y + x) << 2;
      for (let c = 0; c < 3; c++)
        img.data[i + c] = Math.round((from[c]! + (to[c]! - from[c]!) * t) * band);
      img.data[i + 3] = 255;
    }
  }
  writeFileSync(path.join(OUT, file), PNG.sync.write(img));
}

/** Minimal valid single-page PDF with a few lines of Helvetica text. */
function pdf(file: string, lines: string[]) {
  const escape = (s: string) => s.replace(/[\\()]/g, (m) => `\\${m}`);
  const text = lines
    .map((l, i) => `BT /F1 ${i === 0 ? 20 : 12} Tf 72 ${720 - i * 24} Td (${escape(l)}) Tj ET`)
    .join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(body));
    body += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = Buffer.byteLength(body);
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  writeFileSync(path.join(OUT, file), body);
}

png('hero.png', 1200, 600, [37, 99, 235], [16, 185, 129], 40);
png('team.png', 600, 400, [249, 115, 22], [236, 72, 153], 24);
png('product-widget.png', 400, 400, [59, 130, 246], [147, 197, 253], 20);
png('product-sprocket.png', 400, 400, [234, 179, 8], [254, 240, 138], 16);
png('product-gizmo.png', 400, 400, [168, 85, 247], [233, 213, 255], 12);
// Alternate hero used by Phase 3 to test "same URL, new hash" image swaps.
png('hero-alt.png', 1200, 600, [220, 38, 38], [250, 204, 21], 40);

pdf('brochure.pdf', [
  'Fixture Co. Product Brochure',
  'Classic Widget - a dependable widget for everyday use.',
  'Deluxe Sprocket - twelve teeth, zero regrets.',
  'Pocket Gizmo - fits in a pocket.',
]);
pdf('price-list.pdf', [
  'Fixture Co. Price List',
  'Classic Widget ........ $19.99',
  'Deluxe Sprocket ....... $45.00',
  'Pocket Gizmo .......... $8.99',
]);

console.log(`Wrote assets to ${OUT}`);
