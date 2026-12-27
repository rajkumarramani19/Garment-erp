export type Theme = "light" | "dark";

/** Each palette's four key-figure colours; the matching CSS is in store.css. */
export const PALETTES = [
  { id: "pastel", label: "Pastel", swatch: ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"] },
  { id: "mono", label: "Mono", swatch: ["#121212", "#ffffff", "#e2e3de", "#a9aaa4"] },
  { id: "ocean", label: "Ocean", swatch: ["#9fcbef", "#9fdce0", "#cfe3f5", "#8fc6d6"] },
  { id: "sage", label: "Sage", swatch: ["#bfe0c4", "#a9dcc6", "#ece2a8", "#e9c9a7"] },
  { id: "rose", label: "Brand rose", swatch: ["#f3c9c4", "#f6dfc8", "#eab4ae", "#efd9d3"] },
] as const;
export type Palette = (typeof PALETTES)[number]["id"];

export const parseTheme = (value?: string): Theme => (value === "dark" ? "dark" : "light");
export const parsePalette = (value?: string): Palette => PALETTES.find((p) => p.id === value)?.id ?? "pastel";
