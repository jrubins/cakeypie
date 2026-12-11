/** The site an image came from, for its credit: "en.wikipedia.org", without "www.". */
export function hostname(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '');
}
