import type { MetadataRoute } from "next";
import { appUrl, isClientMode, singleTenantSlug } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl();
  const lastModified = new Date();
  const client = isClientMode();
  const slug = singleTenantSlug();

  if (client) {
    return slug
      ? [
          {
            url: `${base}/b/${slug}`,
            lastModified,
            changeFrequency: "weekly",
            priority: 1,
          },
        ]
      : [];
  }

  return [
    { url: `${base}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/start`, lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/refund-policy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];
}
