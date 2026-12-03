import type { MetadataRoute } from "next";
import { isPreview } from "@/lib/site-mode";

export default function robots(): MetadataRoute.Robots {
  return isPreview ? { rules: { userAgent: "*", disallow: "/" } } : { rules: { userAgent: "*", allow: "/", disallow: "/api/" } };
}
