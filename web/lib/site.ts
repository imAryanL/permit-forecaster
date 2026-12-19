// This file has the site's address and the city page links, used by the page titles and the sitemap.

// The one place to change if the site gets its own domain.
export const siteUrl = "https://brickpermit.vercel.app";

// "san_francisco" becomes "/permit-times/san-francisco"
export function cityPath(id: string) {
  return `/permit-times/${id.replace("_", "-")}`;
}
