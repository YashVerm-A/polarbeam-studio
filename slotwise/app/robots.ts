import type { MetadataRoute } from "next";
import { appUrl, isClientMode, singleTenantSlug } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = appUrl();

  if (isClientMode()) {
    const slug = singleTenantSlug();
    return {
      rules: {
        userAgent: "*",
        allow: slug ? [`/b/${slug}`] : ["/"],
        disallow: ["/dashboard", "/api", "/login"],
      },
      sitemap: `${base}/sitemap.xml`,
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/start", "/privacy", "/terms", "/refund-policy"],
      disallow: ["/dashboard", "/api", "/login"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
