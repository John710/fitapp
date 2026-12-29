import type { MetadataRoute } from "next";

/**
 * FitApp PWA manifest. The app is online-only: no offline page or cached shell,
 * only the icons and the shared push-only service worker.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FitApp",
    short_name: "FitApp",
    description: "Self-hosted personal health and fitness diary",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fbf9f4",
    theme_color: "#3c7a54",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
