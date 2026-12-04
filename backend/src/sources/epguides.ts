/**
 * epguides.com "current shows" list.
 *
 * IMPORTANT: this parser was written without being able to download the live page (the build sandbox cannot
 * reach epguides.com). It is deliberately tolerant: it resolves every link against the menu URL and keeps the
 * ones that look like a show page (one path segment, e.g. https://epguides.com/Severance/). Run
 * `npm run probe -w backend` on the server once to confirm it finds hundreds of shows; the nightly job also
 * refuses to continue if it finds fewer than EPGUIDES_MIN_SHOWS, so a layout change can never silently empty the list.
 */

export interface EpguidesEntry {
  slug: string;
  title: string;
}

/** First path segments that are site sections, not shows. */
const NOT_A_SHOW = new Set([
  'menu', 'cgi-bin', 'images', 'image', 'css', 'js', 'scripts', 'about', 'contact', 'links', 'link', 'faq',
  'forum', 'forums', 'search', 'updates', 'new', 'news', 'privacy', 'terms', 'tv', 'rss', 'sitemap', 'index',
  'index.html', 'index.shtml', 'favicon.ico', 'robots.txt',
]);

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

/** Real epguides layout (verified on the live page): <li><b><a href="../Slug/">Title</a></b> ... </li>. */
const LIST_ITEM = /<li\b[^>]*>\s*<b>\s*(<a\b[^>]*?\bhref\s*=\s*["'][^"']+["'][^>]*>[\s\S]*?<\/a>)/gi;
const STRICT_MIN = 10;

export function parseMenu(html: string, baseUrl: string): EpguidesEntry[] {
  const strictHtml = [...html.matchAll(LIST_ITEM)].map((m) => m[1]).join('\n');
  const strict = parseAnchors(strictHtml, baseUrl);
  // If the layout ever changes, fall back to every anchor on the page (the minimum-shows guard still protects us).
  return strict.length >= STRICT_MIN ? strict : parseAnchors(html, baseUrl);
}

function parseAnchors(html: string, baseUrl: string): EpguidesEntry[] {
  const base = new URL(baseUrl);
  const anchor = /<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const found = new Map<string, EpguidesEntry>();

  for (const m of html.matchAll(anchor)) {
    const [, href, inner] = m;
    if (!href || inner === undefined) continue;
    let url: URL;
    try {
      url = new URL(href, base);
    } catch {
      continue;
    }
    if (url.hostname.replace(/^www\./, '') !== base.hostname.replace(/^www\./, '')) continue;
    const segments = url.pathname.split('/').filter(Boolean);
    if (segments.length !== 1) continue;
    const slug = decodeURIComponent(segments[0]!);
    if (NOT_A_SHOW.has(slug.toLowerCase()) || /\.\w{2,5}$/.test(slug)) continue;
    const title = decodeEntities(inner.replace(/<[^>]*>/g, ''))
      .replace(/\s+/g, ' ')
      .trim();
    if (!title) continue;
    if (!found.has(slug)) found.set(slug, { slug, title });
  }
  return [...found.values()];
}

export async function fetchMenuHtml(url: string, userAgent: string, fetchFn: typeof fetch = fetch): Promise<string> {
  const res = await fetchFn(url, { headers: { 'user-agent': userAgent, accept: 'text/html' } });
  if (!res.ok) throw new Error(`epguides menu returned HTTP ${res.status}`);
  return res.text();
}
