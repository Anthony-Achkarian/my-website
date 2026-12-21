import { getProductById, getVariant, type Product } from "./products";

/** Shown on the site but sold by inquiry only: the drone sends buyers to the contact form. */
export const INQUIRY_ONLY = new Set<string>(["ark-tactical-x1"]);

/** One line in a cart. Prices are never stored here; they always come from lib/products.ts. */
export type CartItem = {
  productId: string;
  size: string;
  color: string;
  quantity: number;
};

export const MAX_QUANTITY = 10;
export const MAX_LINES = 20;

export const lineKey = (item: Pick<CartItem, "productId" | "size" | "color">) =>
  `${item.productId}|${item.size}|${item.color}`;

export type PricedLine = CartItem & {
  product: Product;
  /** In cents. */
  unitPrice: number;
  /** "M / French Navy", or "" for products without options. */
  label: string;
  printfulVariantId?: number;
  printfulExternalVariantId?: string;
};

/** Looks a line up in the catalogue. Null when it can't be bought (unknown, inquiry-only, no such size). */
export function priceLine(item: CartItem): PricedLine | null {
  const product = getProductById(item.productId);
  if (!product || INQUIRY_ONLY.has(product.id)) return null;
  const variant = product.variants ? getVariant(product, item.size, item.color) : null;
  if (product.variants && !variant) return null;
  const unitPrice = variant?.price ?? product.price;
  if (!unitPrice) return null;
  const source = variant ?? product;
  if (!source.printfulVariantId && !source.printfulExternalVariantId) return null;
  return {
    ...item,
    product,
    unitPrice,
    label: [item.size, item.color].filter(Boolean).join(" / "),
    printfulVariantId: source.printfulVariantId,
    printfulExternalVariantId: source.printfulExternalVariantId,
  };
}

/**
 * Cleans anything that claims to be a cart (from the browser, the database or a
 * request): drops lines that can't be bought, adds up duplicate lines and keeps
 * quantities between 1 and MAX_QUANTITY.
 */
export function sanitizeCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const lines = new Map<string, CartItem>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const { productId, size, color, quantity } = entry as Record<string, unknown>;
    if (typeof productId !== "string") continue;
    const item: CartItem = {
      productId,
      size: typeof size === "string" ? size : "",
      color: typeof color === "string" ? color : "",
      quantity: Math.floor(Number(quantity)),
    };
    if (!(item.quantity >= 1) || !priceLine(item)) continue;
    const key = lineKey(item);
    const previous = lines.get(key)?.quantity ?? 0;
    lines.set(key, { ...item, quantity: Math.min(MAX_QUANTITY, previous + item.quantity) });
  }
  return [...lines.values()].slice(0, MAX_LINES);
}

/**
 * Joins a saved cart with the one in this browser after signing in. The browser
 * keeps a copy of the saved cart, so the same line in both is one line: keep
 * the larger quantity instead of adding them up.
 */
export function mergeCarts(saved: CartItem[], local: CartItem[]): CartItem[] {
  const lines = new Map<string, CartItem>();
  for (const item of [...saved, ...local]) {
    const key = lineKey(item);
    const previous = lines.get(key);
    lines.set(key, previous ? { ...previous, quantity: Math.max(previous.quantity, item.quantity) } : item);
  }
  return sanitizeCart([...lines.values()]);
}

export const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;
