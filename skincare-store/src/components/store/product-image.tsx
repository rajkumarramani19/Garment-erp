import type { PackKind, StoreProduct } from "@/lib/store/types";

const SHAPES: Record<PackKind, string> = {
  dropper: "M25 6h6v9h-6zM22 15h12v5H22zM18 24c0-3 2-4 4-4h12c2 0 4 1 4 4v22c0 2-1 3-3 3H21c-2 0-3-1-3-3zM18 30h20v11H18z",
  tube: "M17 7h22l-3 33H20zM21 40h14v9H21zM19 18h18",
  jar: "M12 17h32v9H12zM14 26h28v17c0 3-2 5-5 5H19c-3 0-5-2-5-5zM14 32h28",
  pump: "M26 12h4v7h-4zM19 7h13v5H19zM22 19h12v4H22zM18 23h20v23c0 2-1 3-3 3H21c-2 0-3-1-3-3zM18 30h20v11H18z",
  bar: "M15 18h26c4 0 6 2 6 6v9c0 4-2 6-6 6H15c-4 0-6-2-6-6v-9c0-4 2-6 6-6zM18 24h20v9H18z",
};

export function ProductImage({ product }: { product: StoreProduct }) {
  if (product.imageUrl) {
    // Shopify serves already-resized images from its own CDN
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={product.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-[10px] object-cover" />;
  }
  return (
    <svg viewBox="0 0 56 56" className="well h-14 w-14 shrink-0" aria-hidden="true">
      <path d={SHAPES[product.kind]} fill={product.color} stroke="var(--panel)" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
