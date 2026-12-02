// Static copy and catalog data for the fixture site. Phase 3 adds switchable variants
// (changed text, swapped image, blank meta description) to exercise the content diff.

export const TESTIMONIALS = [
  { quote: 'Fixture Co. made our widgets 40% shinier.', author: 'Ada, Widget Collector' },
  { quote: 'I ordered a sprocket and it arrived as a sprocket.', author: 'Grace, Sprocket Fan' },
  { quote: 'Best fake checkout I have ever used.', author: 'Linus, Professional Shopper' },
  { quote: 'The contact form actually answered back. Wild.', author: 'Barbara, Inquirer' },
] as const;

export interface Product {
  id: string;
  name: string;
  priceCents: number;
  image: string;
  description: string;
}

export const PRODUCTS: Product[] = [
  {
    id: 'widget',
    name: 'Classic Widget',
    priceCents: 1999,
    image: '/assets/product-widget.png',
    description: 'A dependable widget for everyday use.',
  },
  {
    id: 'sprocket',
    name: 'Deluxe Sprocket',
    priceCents: 4500,
    image: '/assets/product-sprocket.png',
    description: 'Twelve teeth. Zero regrets.',
  },
  {
    id: 'gizmo',
    name: 'Pocket Gizmo',
    priceCents: 899,
    image: '/assets/product-gizmo.png',
    description: 'Fits in a pocket. Does gizmo things.',
  },
];

export const RESOURCES = [
  { href: '/assets/brochure.pdf', label: 'Product brochure (PDF)' },
  { href: '/assets/price-list.pdf', label: 'Price list (PDF)' },
] as const;

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Picks a testimonial with an injectable random source, so tests are deterministic. */
export function pickTestimonial(random: () => number = Math.random) {
  const index = Math.floor(random() * TESTIMONIALS.length) % TESTIMONIALS.length;
  return TESTIMONIALS[index]!;
}
