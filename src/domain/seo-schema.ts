import { z } from 'zod';

/**
 * Normalizes a page URL or bare domain into an https:// URL.
 */
export function normalizeAuditUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('URL cannot be empty.');
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withProto);
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    throw new Error(`Invalid URL: "${raw}"`);
  }
  return parsed.toString();
}

export const ActorInputSchema = z.object({
  urls: z
    .array(z.string().min(1))
    .default([])
    .transform((list) => Array.from(new Set(list.map(normalizeAuditUrl)))),
  includeCrawlability: z.boolean().default(true),
  maxIssuesPerPage: z.number().int().min(1).max(100).default(50),
});

export type ActorInput = z.infer<typeof ActorInputSchema>;

export function parseActorInput(raw: unknown): ActorInput {
  return ActorInputSchema.parse(raw ?? {});
}

export type SeoIssueSeverity = 'critical' | 'warning' | 'info';

export interface SeoIssue {
  code: string;
  severity: SeoIssueSeverity;
  message: string;
}

export interface SeoAuditReport {
  url: string;
  finalUrl: string;
  /** HTTP status of the page; null when no response was received (DNS/network error/timeout). */
  statusCode: number | null;
  /** 0-100 score; null when the page could not be fetched. */
  seoScore: number | null;
  title: string | null;
  titleLength: number;
  titlePixelWidth: number;
  metaDescription: string | null;
  metaDescriptionLength: number;
  metaDescriptionPixelWidth: number;
  canonicalUrl: string | null;
  robotsMeta: string | null;
  xRobotsTag: string | null;
  lang: string | null;
  hreflangCount: number;
  h1Count: number;
  h1Texts: string[];
  h2Count: number;
  wordCount: number;
  fleschReadabilityScore: number;
  isSoft404: boolean;
  imagesTotal: number;
  imagesMissingAlt: number;
  internalLinksCount: number;
  externalLinksCount: number;
  openGraphTags: Record<string, string>;
  jsonLdTypes: string[];
  securityHeaders: {
    hsts: boolean;
    csp: boolean;
    xFrameOptions: boolean;
    xContentTypeOptions: boolean;
  };
  robotsTxtFound: boolean | null;
  sitemapUrlsCount: number | null;
  issues: SeoIssue[];
  /** Why the page was not fully audited (network error or HTTP 4xx/5xx); null on success. */
  error: string | null;
  auditedAt: string;
}
