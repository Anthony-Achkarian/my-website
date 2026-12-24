/** Only paths on this site, so a link to /signin can't send people somewhere else afterwards. */
export const safePath = (value: unknown): string =>
  typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : "/";
