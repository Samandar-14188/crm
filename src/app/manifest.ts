import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EduCRM",
    short_name: "EduCRM",
    description: "O'quv markazlar uchun Multi-tenant SaaS CRM/ERP tizimi",
    start_url: "/",
    display: "standalone",
    background_color: "#0B2545",
    theme_color: "#0B2545",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
