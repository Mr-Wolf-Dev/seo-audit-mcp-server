import * as cheerio from 'cheerio';
import type { FetchedPageResponse, SiteCrawlabilityData } from '../ports/seo-source.js';
import type { SeoAuditReport, SeoIssue } from './seo-schema.js';

// Recycled Roboto-Regular glyph advance widths (1000 UPM) for Google SERP pixel truncation checks.
const ROBOTO_WIDTHS: Record<number, number> = {
  32: 250, 33: 258, 34: 338, 35: 603, 36: 569, 37: 865, 38: 686, 39: 238,
  40: 339, 41: 339, 42: 412, 43: 584, 44: 248, 45: 334, 46: 248, 47: 308,
  48: 560, 49: 560, 50: 560, 51: 560, 52: 560, 53: 560, 54: 560, 55: 560,
  56: 560, 57: 560, 58: 258, 59: 258, 60: 584, 61: 584, 62: 584, 63: 480,
  64: 938, 65: 637, 66: 607, 67: 649, 68: 675, 69: 569, 70: 534, 71: 683,
  72: 690, 73: 278, 74: 437, 75: 606, 76: 511, 77: 839, 78: 700, 79: 709,
  80: 588, 81: 709, 82: 613, 83: 585, 84: 547, 85: 676, 86: 603, 87: 887,
  88: 595, 89: 562, 90: 574, 91: 293, 92: 308, 93: 293, 94: 469, 95: 460,
  96: 339, 97: 530, 98: 556, 99: 503, 100: 556, 101: 534, 102: 331, 103: 556,
  104: 556, 105: 238, 106: 238, 107: 506, 108: 238, 109: 839, 110: 556, 111: 556,
  112: 556, 113: 556, 114: 361, 115: 474, 116: 348, 117: 556, 118: 492, 119: 722,
  120: 497, 121: 492, 122: 466, 123: 354, 124: 255, 125: 354, 126: 584,
};

/**
 * Calculates rendered Google SERP pixel width using Roboto-Regular metrics (20pt title, 14pt description).
 */
export function calculateSerpPixelWidth(
  text: string,
  context: 'title' | 'description' = 'title',
): number {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 0;
  const pt = context === 'title' ? 20 : 14;
  let units = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const code = clean.charCodeAt(i);
    units += ROBOTO_WIDTHS[code] ?? (code >= 0x2e80 ? 1000 : 550);
  }
  return Math.round((units * pt) / 1000);
}

/**
 * Calculates Flesch Reading Ease score (0..100) for visible page text.
 */
export function calculateFleschScore(text: string): { wordCount: number; score: number } {
  const words = text.match(/[a-zA-ZÀ-ÿ]+/g) ?? [];
  if (words.length === 0) return { wordCount: 0, score: 100 };

  const sentences = Math.max(
    1,
    text
      .split(/[.!?]+(?:\s+|$)/)
      .filter((s) => s.trim().length > 0).length,
  );

  let syllables = 0;
  for (const raw of words) {
    const w = raw.toLowerCase().replace(/[^a-zàèéìòóù]/g, '');
    if (w.length <= 3) {
      syllables += 1;
      continue;
    }
    const trimmed = w.endsWith('e') && !w.endsWith('le') ? w.slice(0, -1) : w;
    const groups = trimmed.match(/[aeiouyàèéìòóù]{1,2}/gi);
    syllables += Math.max(1, groups ? groups.length : 1);
  }

  const rawScore =
    206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length);
  return {
    wordCount: words.length,
    score: Math.round(Math.max(0, Math.min(100, rawScore)) * 10) / 10,
  };
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | null {
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      if (Array.isArray(v)) return v.join(', ');
      return v ?? null;
    }
  }
  return null;
}

/**
 * Counts `<loc>` URL entries inside an XML sitemap or sitemapindex body.
 */
export function countSitemapUrls(xml: string): number {
  const matches = xml.match(/<loc>\s*https?:\/\/[^<]+<\/loc>/gi);
  return matches ? matches.length : 0;
}

/**
 * Extracts `Sitemap:` directives from `robots.txt`.
 */
export function extractRobotsSitemaps(robotsTxt: string): string[] {
  const sitemaps: string[] = [];
  for (const line of robotsTxt.split(/\r?\n/)) {
    const m = line.match(/^\s*sitemap\s*:\s*(\S+)/i);
    if (m?.[1]) sitemaps.push(m[1].trim());
  }
  return sitemaps;
}

const SOFT_404_PATTERNS = [
  /page not found/i,
  /404\s*(error|not found)/i,
  /could not be found/i,
  /pagina non trovata/i,
];

/**
 * Performs a full HTTP-only technical SEO audit on a fetched HTML page + optional crawlability data.
 */
export function analyzeSeoPage(
  page: FetchedPageResponse,
  crawlability?: SiteCrawlabilityData,
  maxIssues = 50,
): SeoAuditReport {
  const $ = cheerio.load(page.html);
  const issues: SeoIssue[] = [];
  let score = 100;

  const addIssue = (code: string, severity: SeoIssue['severity'], message: string, penalty: number) => {
    score -= penalty;
    if (issues.length < maxIssues) {
      issues.push({ code, severity, message });
    }
  };

  if (page.statusCode >= 400) {
    addIssue('HTTP_ERROR', 'critical', `Page returned HTTP ${page.statusCode}.`, 40);
  }

  const title = $('title').first().text().replace(/\s+/g, ' ').trim() || null;
  const titleLength = title?.length ?? 0;
  const titlePixelWidth = title ? calculateSerpPixelWidth(title, 'title') : 0;

  if (!title) {
    addIssue('TITLE_MISSING', 'critical', 'Missing <title> tag.', 15);
  } else if (titlePixelWidth > 580 || titleLength > 65) {
    addIssue(
      'TITLE_TOO_LONG',
      'warning',
      `Title may truncate in Google SERP (${titleLength} chars, ${titlePixelWidth}px > 580px).`,
      5,
    );
  } else if (titleLength < 20) {
    addIssue('TITLE_TOO_SHORT', 'warning', `Title is short (${titleLength} chars).`, 4);
  }

  const metaDescription =
    $('meta[name="description"]').attr('content')?.replace(/\s+/g, ' ').trim() || null;
  const metaDescriptionLength = metaDescription?.length ?? 0;
  const metaDescriptionPixelWidth = metaDescription
    ? calculateSerpPixelWidth(metaDescription, 'description')
    : 0;

  if (!metaDescription) {
    addIssue('META_DESC_MISSING', 'warning', 'Missing meta description.', 10);
  } else if (metaDescriptionPixelWidth > 985 || metaDescriptionLength > 165) {
    addIssue(
      'META_DESC_TOO_LONG',
      'warning',
      `Meta description may truncate (${metaDescriptionLength} chars, ${metaDescriptionPixelWidth}px).`,
      3,
    );
  }

  const canonicalUrl = $('link[rel="canonical"]').attr('href')?.trim() || null;
  if (!canonicalUrl) {
    addIssue('CANONICAL_MISSING', 'warning', 'Missing rel="canonical" link tag.', 6);
  }

  const robotsMeta = $('meta[name="robots"]').attr('content')?.trim() || null;
  const xRobotsTag = getHeader(page.headers, 'x-robots-tag');
  if (
    (robotsMeta && /noindex/i.test(robotsMeta)) ||
    (xRobotsTag && /noindex/i.test(xRobotsTag))
  ) {
    addIssue('NOINDEX_DIRECTIVE', 'info', 'Page has a noindex directive.', 0);
  }

  const lang = $('html').attr('lang')?.trim() || null;
  if (!lang) {
    addIssue('HTML_LANG_MISSING', 'info', 'Missing lang attribute on <html>.', 2);
  }

  const hreflangCount = $('link[rel="alternate"][hreflang]').length;

  const h1Texts = $('h1')
    .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
    .get()
    .filter(Boolean);
  const h1Count = h1Texts.length;
  const h2Count = $('h2').length;

  if (h1Count === 0) {
    addIssue('H1_MISSING', 'critical', 'Missing <h1> heading.', 10);
  } else if (h1Count > 1) {
    addIssue('MULTIPLE_H1', 'warning', `Found ${h1Count} <h1> tags (expected 1).`, 4);
  }

  // Extract visible body text for readability & soft-404 checks
  const bodyClone = cheerio.load(page.html);
  bodyClone('script, style, noscript').remove();
  const visibleText = bodyClone('body').text().replace(/\s+/g, ' ').trim();
  const { wordCount, score: fleschReadabilityScore } = calculateFleschScore(visibleText);

  if (wordCount < 100 && page.statusCode === 200) {
    addIssue('THIN_CONTENT', 'warning', `Low visible word count (${wordCount} words).`, 5);
  }

  const isSoft404 =
    page.statusCode === 200 &&
    wordCount < 250 &&
    SOFT_404_PATTERNS.some((p) => p.test(`${title ?? ''} ${h1Texts.join(' ')}`));
  if (isSoft404) {
    addIssue('SOFT_404', 'critical', 'Page returns HTTP 200 but looks like a Soft 404.', 20);
  }

  let imagesTotal = 0;
  let imagesMissingAlt = 0;
  $('img').each((_, el) => {
    imagesTotal += 1;
    const alt = $(el).attr('alt');
    if (alt === undefined || alt.trim() === '') {
      imagesMissingAlt += 1;
    }
  });
  if (imagesMissingAlt > 0) {
    addIssue(
      'IMAGES_MISSING_ALT',
      'warning',
      `${imagesMissingAlt} of ${imagesTotal} images are missing alt attributes.`,
      Math.min(8, imagesMissingAlt * 2),
    );
  }

  let internalLinksCount = 0;
  let externalLinksCount = 0;
  let baseHost = '';
  try {
    baseHost = new URL(page.finalUrl || page.url).hostname.replace(/^www\./, '');
  } catch {
    baseHost = '';
  }

  $('a[href]').each((_, el) => {
    const href = $(el).attr('href')?.trim();
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
      return;
    }
    try {
      const resolved = new URL(href, page.finalUrl || page.url);
      if (resolved.hostname.replace(/^www\./, '') === baseHost) {
        internalLinksCount += 1;
      } else {
        externalLinksCount += 1;
      }
    } catch {
      // ignore invalid href
    }
  });

  const openGraphTags: Record<string, string> = {};
  $('meta[property^="og:"]').each((_, el) => {
    const prop = $(el).attr('property')?.trim();
    const content = $(el).attr('content')?.trim();
    if (prop && content) openGraphTags[prop] = content;
  });

  const jsonLdTypes: string[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const parsed = JSON.parse($(el).text()) as Record<string, unknown> | Array<Record<string, unknown>>;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (typeof item['@type'] === 'string') {
          jsonLdTypes.push(item['@type']);
        }
      }
    } catch {
      // ignore malformed JSON-LD
    }
  });

  const securityHeaders = {
    hsts: Boolean(getHeader(page.headers, 'strict-transport-security')),
    csp: Boolean(getHeader(page.headers, 'content-security-policy')),
    xFrameOptions: Boolean(getHeader(page.headers, 'x-frame-options')),
    xContentTypeOptions: Boolean(getHeader(page.headers, 'x-content-type-options')),
  };
  if (!securityHeaders.hsts) {
    addIssue('HSTS_MISSING', 'info', 'Missing Strict-Transport-Security header.', 2);
  }

  const robotsTxtFound = crawlability ? crawlability.robotsTxtFound : null;
  const sitemapUrlsCount = crawlability
    ? crawlability.sitemapFound
      ? countSitemapUrls(crawlability.sitemapBody)
      : 0
    : null;

  if (crawlability && !crawlability.robotsTxtFound) {
    addIssue('ROBOTS_TXT_MISSING', 'info', 'No robots.txt found at site root.', 2);
  }

  return {
    url: page.url,
    finalUrl: page.finalUrl,
    statusCode: page.statusCode,
    seoScore: Math.max(0, Math.min(100, score)),
    title,
    titleLength,
    titlePixelWidth,
    metaDescription,
    metaDescriptionLength,
    metaDescriptionPixelWidth,
    canonicalUrl,
    robotsMeta,
    xRobotsTag,
    lang,
    hreflangCount,
    h1Count,
    h1Texts,
    h2Count,
    wordCount,
    fleschReadabilityScore,
    isSoft404,
    imagesTotal,
    imagesMissingAlt,
    internalLinksCount,
    externalLinksCount,
    openGraphTags,
    jsonLdTypes,
    securityHeaders,
    robotsTxtFound,
    sitemapUrlsCount,
    issues,
    error: null,
    auditedAt: new Date().toISOString(),
  };
}
