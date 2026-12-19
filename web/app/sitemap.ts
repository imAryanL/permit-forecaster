// This file makes /sitemap.xml, the list of pages Google should know about.

import type { MetadataRoute } from "next";
import { cities } from "@/lib/labels";
import { cityPath, siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl }, ...cities.map((city) => ({ url: siteUrl + cityPath(city.id) }))];
}
