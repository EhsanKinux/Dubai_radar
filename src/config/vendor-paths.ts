/**
 * Where vendor files are served from. Kept apart from `vendor.ts` so the
 * service worker can import it without bundling the libraries' package.json.
 */
export const vendorPathPrefix = "/vendor/";
