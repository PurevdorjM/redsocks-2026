/**
 * SITE_MODE=public  -> indexable, no preview label (final release).
 * anything else     -> preview: noindex + "Туршилтын хувилбар" label (safe default).
 * Read at build time: the page is statically prerendered, so rebuild after changing it.
 */
export function resolveSiteMode(value: string | undefined): "public" | "preview" {
  return value?.trim().toLowerCase() === "public" ? "public" : "preview";
}

export const siteMode = resolveSiteMode(process.env.SITE_MODE);
export const isPreview = siteMode === "preview";
