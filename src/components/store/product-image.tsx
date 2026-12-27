import type { GarmentKind, StoreProduct } from "@/lib/store/types";

const SHAPES: Record<GarmentKind, string> = {
  tee: "M17 12l-9 6 4 9 5-2v23h22V25l5 2 4-9-9-6c-2 4-15 4-22 0z",
  shirt: "M18 11l-10 7 3 20h6V26v22h22V26v12h6l3-20-10-7-10 7zM28 18v30",
  hoodie: "M20 13c0-7 16-7 16 0l11 6 2 23h-7V28v20H14V28v14H7l2-23zM20 13c2 8 14 8 16 0M21 36h14v8H21z",
  dress: "M20 8v7l3 9-9 25h28l-9-25 3-9V8c-3 6-13 6-16 0zM23 24h10",
  trousers: "M18 8h20l4 41H31l-3-26-3 26H14zM18 13h20",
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
