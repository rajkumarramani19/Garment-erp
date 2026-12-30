import type { MetadataRoute } from "next";

/** Lets the phone or computer install this as an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "My Agent",
    short_name: "My Agent",
    start_url: "/",
    display: "standalone",
    background_color: "#050b14",
    theme_color: "#050b14",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
