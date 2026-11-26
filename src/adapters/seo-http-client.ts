import { gotScraping } from 'got-scraping';
import { extractRobotsSitemaps } from '../domain/seo-analyzer.js';
import type {
  FetchedPageResponse,
  SeoSource,
  SiteCrawlabilityData,
} from '../ports/seo-source.js';

async function safeGetText(url: string): Promise<{ status: number; body: string }> {
  try {
    const res = await gotScraping({
      url,
      http2: false,
      timeout: { request: 10000 },
      throwHttpErrors: false,
    });
    return { status: res.statusCode, body: res.body ?? '' };
  } catch {
    return { status: 0, body: '' };
  }
}

/**
 * HTTP-only SEO page & crawlability fetcher using got-scraping.
 */
export class SeoHttpClient implements SeoSource {
  async fetchPage(url: string): Promise<FetchedPageResponse> {
    const res = await gotScraping({
      url,
      http2: false,
      timeout: { request: 15000 },
      throwHttpErrors: false,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    return {
      url,
      finalUrl: res.url || url,
      statusCode: res.statusCode,
      headers: res.headers as Record<string, string | string[] | undefined>,
      html: res.body ?? '',
    };
  }

  async fetchSiteCrawlability(origin: string): Promise<SiteCrawlabilityData> {
    const cleanOrigin = origin.replace(/\/+$/, '');
    const robotsTxtUrl = `${cleanOrigin}/robots.txt`;
    const robotsRes = await safeGetText(robotsTxtUrl);
    const robotsTxtFound = robotsRes.status >= 200 && robotsRes.status < 300;

    const declaredSitemaps = robotsTxtFound ? extractRobotsSitemaps(robotsRes.body) : [];
    const sitemapUrl = declaredSitemaps[0] ?? `${cleanOrigin}/sitemap.xml`;
    const sitemapRes = await safeGetText(sitemapUrl);
    const sitemapFound =
      sitemapRes.status >= 200 && sitemapRes.status < 300 && /<(urlset|sitemapindex)/i.test(sitemapRes.body);

    return {
      robotsTxtUrl,
      robotsTxtFound,
      robotsTxtBody: robotsTxtFound ? robotsRes.body : '',
      sitemapUrl,
      sitemapFound,
      sitemapBody: sitemapFound ? sitemapRes.body : '',
    };
  }
}
