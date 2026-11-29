// TRUFiT Performance Wellness product catalog — shared shape for every digital product
// (LawAid AI, TRUFiT Mind Mastery, STAI@School, …) so a future local-first Performance Wellness
// dashboard can list what a customer owns. Prices are display copies; the server is authoritative.

export type ProductId = 'lawaid-ai' | 'mind-mastery' | 'stai-at-school';

export interface Product {
  id: ProductId;
  name: string;
  tagline: string;
  priceCents: number;
  /** Optional credit toward this product when the customer already owns another. */
  credit?: { from: ProductId; label: string };
  status: 'available' | 'coming-soon';
}

export const PRODUCTS: Record<ProductId, Product> = {
  'lawaid-ai': {
    id: 'lawaid-ai',
    name: 'LawAid AI',
    tagline: 'Navigate legal and personal life transitions with organization, accountability and Performance Wellness.',
    priceCents: 4999,
    status: 'available',
  },
  'mind-mastery': {
    id: 'mind-mastery',
    name: 'TRUFiT Mind Mastery',
    tagline: 'The foundational 30-day transformational program.',
    priceCents: 19700,
    credit: { from: 'lawaid-ai', label: 'Purchase credit' },
    status: 'available',
  },
  'stai-at-school': {
    id: 'stai-at-school',
    name: 'STAI@School',
    tagline: 'Performance Wellness for students and families.',
    priceCents: 0,
    status: 'coming-soon',
  },
};

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** Mind Mastery price after crediting what was paid for LawAid AI. */
export function mindMasteryWithCredit(lawaidPaidCents = PRODUCTS['lawaid-ai'].priceCents) {
  const price = PRODUCTS['mind-mastery'].priceCents;
  return { price, credit: lawaidPaidCents, total: price - lawaidPaidCents };
}
