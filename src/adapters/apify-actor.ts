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

/**
 * Audits a single URL with optional site-level robots.txt + sitemap.xml inspection.
 */
export async function auditSingleUrl(
  url: string,
  source: SeoSource,
  includeCrawlability = true,
  maxIssues = 50,
): Promise<SeoAuditReport> {
  const page = await source.fetchPage(url);
  const origin = new URL(page.finalUrl || url).origin;
  const crawlability = includeCrawlability
    ? await source.fetchSiteCrawlability(origin)
    : undefined;

  return analyzeSeoPage(page, crawlability, maxIssues);
}

/**
 * Validates input, audits all URLs, pushes to dataset, and charges PPE events.
 */
export async function runSeoAuditExtraction(
  rawInput: unknown,
  deps: ExtractionDependencies,
): Promise<SeoAuditReport[]> {
  const input = parseActorInput(rawInput);
  if (input.urls.length === 0) {
    return [];
  }

  const reports: SeoAuditReport[] = [];
  for (const url of input.urls) {
    reports.push(
      await auditSingleUrl(url, deps.source, input.includeCrawlability, input.maxIssuesPerPage),
    );
  }

  if (reports.length > 0) {
    await deps.pushData(reports);
    await deps.billing.charge('page-audited', reports.length);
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
