import { Actor } from 'apify';
import { analyzeSeoPage } from '../domain/seo-analyzer.js';
import { parseActorInput, type SeoAuditReport } from '../domain/seo-schema.js';
import type { SeoSource } from '../ports/seo-source.js';
import type { BillingMeter } from '../shared/billing-meter.js';

export type SeoBillingEvent = 'page-audited' | 'mcp-query';

export interface ExtractionDependencies {
  source: SeoSource;
  billing: BillingMeter<SeoBillingEvent>;
  pushData: (items: SeoAuditReport[]) => Promise<void>;
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' && !err.message.includes(code)
      ? `${code}: ${err.message}`
      : err.message;
  }
  return String(err);
}

function describeHttpFailure(status: number): string {
  if (status === 429) return 'HTTP 429: rate limited by the site, try again later';
  if (status === 401 || status === 403) return `HTTP ${status}: access blocked by the site`;
  if (status === 404 || status === 410) return `HTTP ${status}: page not found`;
  if (status >= 500) return `HTTP ${status}: site server error`;
  return `HTTP ${status}: page not available`;
}

/** Record for a URL that returned no response: every page metric is unknown, not zero. */
function buildFailedAudit(url: string, error: string): SeoAuditReport {
  return {
    url,
    finalUrl: url,
    statusCode: null,
    seoScore: null,
    title: null,
    titleLength: 0,
    titlePixelWidth: 0,
    metaDescription: null,
    metaDescriptionLength: 0,
    metaDescriptionPixelWidth: 0,
    canonicalUrl: null,
    robotsMeta: null,
    xRobotsTag: null,
    lang: null,
    hreflangCount: 0,
    h1Count: 0,
    h1Texts: [],
    h2Count: 0,
    wordCount: 0,
    fleschReadabilityScore: 0,
    isSoft404: false,
    imagesTotal: 0,
    imagesMissingAlt: 0,
    internalLinksCount: 0,
    externalLinksCount: 0,
    openGraphTags: {},
    jsonLdTypes: [],
    securityHeaders: { hsts: false, csp: false, xFrameOptions: false, xContentTypeOptions: false },
    robotsTxtFound: null,
    sitemapUrlsCount: null,
    issues: [],
    error,
    auditedAt: new Date().toISOString(),
  };
}

/**
 * Audits a single URL with optional site-level robots.txt + sitemap.xml inspection.
 * Never throws for an unreachable page: it returns a record with `error` set instead.
 * HTTP 4xx/5xx pages are still audited (HTTP_ERROR issue) but carry `error` too,
 * so callers bill only records with `error === null`.
 */
export async function auditSingleUrl(
  url: string,
  source: SeoSource,
  includeCrawlability = true,
  maxIssues = 50,
): Promise<SeoAuditReport> {
  let page;
  try {
    page = await source.fetchPage(url);
  } catch (err) {
    return buildFailedAudit(url, `Network error: ${errorMessage(err)}`);
  }
  const origin = new URL(page.finalUrl || url).origin;
  const crawlability = includeCrawlability ? await source.fetchSiteCrawlability(origin) : undefined;

  const report = analyzeSeoPage(page, crawlability, maxIssues);
  if (page.statusCode >= 400) {
    return { ...report, error: describeHttpFailure(page.statusCode) };
  }
  return report;
}

/**
 * Validates input and audits URLs one at a time: each report is pushed (and, when
 * successful, charged) before the next URL starts, so a later crash loses nothing.
 */
export async function runSeoAuditExtraction(
  rawInput: unknown,
  deps: ExtractionDependencies,
): Promise<SeoAuditReport[]> {
  const input = parseActorInput(rawInput);
  const reports: SeoAuditReport[] = [];

  for (const url of input.urls) {
    const report = await auditSingleUrl(
      url,
      deps.source,
      input.includeCrawlability,
      input.maxIssuesPerPage,
    );
    reports.push(report);
    await deps.pushData([report]);
    // Failed fetches and HTTP error pages are pushed (with `error`) but never billed.
    if (report.error === null) {
      await deps.billing.charge('page-audited', 1);
    }
  }

  return reports;
}

/**
 * Runs the standard batch Apify Actor extraction mode.
 */
export async function runActorBatch(
  source: SeoSource,
  billing: BillingMeter<SeoBillingEvent>,
): Promise<void> {
  const input = await Actor.getInput();
  await runSeoAuditExtraction(input, {
    source,
    billing,
    pushData: async (items) => {
      await Actor.pushData(items);
    },
  });
}
