/** The part of Cloudflare's runtime module the theme uses; `app/lib/imageSizes.ts` imports it on the server only. */
declare module 'cloudflare:workers' {
  export function waitUntil(promise: Promise<unknown>): void;
}
