import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // The dashboard is gated anyway; this keeps it out of crawl queues too.
    rules: { userAgent: "*", allow: "/", disallow: ["/analytics"] },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
