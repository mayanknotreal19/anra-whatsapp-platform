import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Anra", short_name: "Anra", description: "WhatsApp marketing and AI replies for Indian businesses", start_url: "/", display: "standalone", background_color: "#f7f7ef", theme_color: "#075e54", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
