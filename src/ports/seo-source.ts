export interface FetchedPageResponse {
  url: string;
  finalUrl: string;
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  html: string;
}

export interface SiteCrawlabilityData {
  robotsTxtUrl: string;
  robotsTxtFound: boolean;
  robotsTxtBody: string;
  sitemapUrl: string;
  sitemapFound: boolean;
  sitemapBody: string;
}

export interface SeoSource {
  fetchPage(url: string): Promise<FetchedPageResponse>;
  fetchSiteCrawlability(origin: string): Promise<SiteCrawlabilityData>;
}
