/** The store's Telegram name, from a setting that may be a full link (`https://t.me/acme`).
 *  `<salla-contacts>` prints the value as the link's text and builds the same link from the name,
 *  so the visitor reads "acme" and not a web address. Any other link is returned as it is. */
export function telegramName(value: string): string {
  return value.trim().replace(/^(?:https?:\/\/)?(?:www\.)?t\.me\/(?=[^/])/i, '').replace(/^@/, '');
}
