import type { MetadataRoute } from "next";
import { SITE } from "@/lib/constants";

/** Only public pages are listed; the portal itself sits behind a login. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: `${SITE.url}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE.url}/login`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE.url}/forgot-password`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];
}
