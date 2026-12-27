import type { MetadataRoute } from "next";
import { SITE_URL } from "@/app/layout";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/design-system",
        "/cart",
        "/checkout",
        "/payment",
        "/account",
        "/login",
        "/register",
        "/admin",
        "/in-store",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
