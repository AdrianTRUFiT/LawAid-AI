// TRUFiT Performance Wellness product catalog — shared shape for every digital product
// (LawAid AI, TRUFiT Mind Mastery, STAI@School, …) so a future local-first Performance Wellness
// dashboard can list what a customer owns. Prices are display copies; the server is authoritative.
//
// Commercial authority (founder, 29 Nov 2026): LawAid AI $49 one-time; TRUFiT Mind Mastery $197
// one-time; combined $246; no purchase credits or discounted upgrades; Mind Warriors Tribe free.

export type ProductId = 'lawaid-ai' | 'mind-mastery' | 'stai-at-school';

export interface Product {
  id: ProductId;
  name: string;
  tagline: string;
  priceCents: number;
  status: 'available' | 'coming-soon';
}

export const PRODUCTS: Record<ProductId, Product> = {
  'lawaid-ai': {
    id: 'lawaid-ai',
    name: 'LawAid AI',
    tagline: 'Navigate legal and personal life transitions with organization, accountability and Performance Wellness.',
    priceCents: 4900,
    status: 'available',
  },
  'mind-mastery': {
    id: 'mind-mastery',
    name: 'TRUFiT Mind Mastery',
    tagline: 'The foundational 30-day transformational program.',
    priceCents: 19700,
    status: 'available',
  },
  'stai-at-school': {
    id: 'stai-at-school',
    name: 'STAI@School',
    tagline: 'Performance Wellness for students and families.',
    priceCents: 4900,
    status: 'coming-soon',
  },
};

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
/** "$49", "$197" for whole-dollar prices. */
export const priceLabel = (cents: number) => (cents % 100 === 0 ? `$${cents / 100}` : money(cents));

/** LawAid AI + Mind Mastery at full price: $246. */
export const COMBINED_CENTS = PRODUCTS['lawaid-ai'].priceCents + PRODUCTS['mind-mastery'].priceCents;
