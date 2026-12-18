export type Product = { id: string; slug: string; name: string; nameRw: string; description: string; descriptionRw: string; image: string; price: number; stock: number; madeToOrder?: boolean; occasions: string[]; preview?: boolean; note?: string; badge?: string };
export type Zone = { id: string; name: string; charge: number };
export type WrapChoice = 'ivory' | 'blush';
export type PresentationChoice = 'signature' | 'gift-boxed';
export type CartLine = { productId: string; quantity: number; wrap?: WrapChoice; presentation?: PresentationChoice };
export const money = (amount: number) => new Intl.NumberFormat('en-RW', { style: 'currency', currency: 'RWF', maximumFractionDigits: 0 }).format(amount);
export const previewProducts: Product[] = [
  ['blush', 'The Blush Muse', 'Peonies and garden roses', ['Birthdays', 'Weddings']],
  ['white', 'Cloud Nine', 'White roses, daisies and eucalyptus', ['Funeral & sympathy', 'Weddings']],
  ['peach', 'Peach, Please', 'Ranunculus, roses and sunshine', ['Birthdays', 'Graduations']],
  ['lilac', 'Lavender Daydream', 'Lilacs, mauve roses and quiet beauty', ['Anniversaries', 'Get well']],
].map(([id, name, note, occasions]) => ({ id: String(id), slug: String(id), name: String(name), nameRw: '', description: String(note), descriptionRw: '', note: String(note), image: `/images/pupu-${id}.webp`, price: 0, stock: 0, occasions: occasions as string[], preview: true, badge: 'INSPIRATION' }));
export function readCart(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.filter((v): v is CartLine => {
    if (!v || typeof v.productId !== 'string' || v.productId.length > 100 || !Number.isInteger(v.quantity) || v.quantity < 1 || v.quantity > 20 || seen.has(v.productId)) return false;
    seen.add(v.productId); return true;
  }).slice(0, 30).map(({ productId, quantity, wrap, presentation }) => {
    const line: CartLine = { productId, quantity };
    if (wrap === 'ivory' || wrap === 'blush') line.wrap = wrap;
    if (presentation === 'signature' || presentation === 'gift-boxed') line.presentation = presentation;
    return line;
  });
}
