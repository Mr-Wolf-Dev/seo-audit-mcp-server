import { describe, expect, it } from 'vitest';
import {
  analyzeSeoPage,
  calculateFleschScore,
  calculateSerpPixelWidth,
  countSitemapUrls,
  extractRobotsSitemaps,
} from '../../src/domain/seo-analyzer.js';
import { normalizeAuditUrl, parseActorInput } from '../../src/domain/seo-schema.js';

describe('seo-schema', () => {
  it('normalizes URLs and deduplicates input', () => {
    expect(normalizeAuditUrl('apify.com')).toBe('https://apify.com/');
    const parsed = parseActorInput({ urls: ['apify.com', 'https://apify.com/'] });
    expect(parsed.urls).toEqual(['https://apify.com/']);
  });
});

describe('seo-analyzer (SERP pixel width, readability, DOM & crawlability)', () => {
  it('calculates Google SERP pixel width and Flesch readability', () => {
    const px = calculateSerpPixelWidth('Apify: Full-Stack Web Scraping & Data Platform', 'title');
    expect(px).toBeGreaterThan(300);
    expect(px).toBeLessThan(580);

    const flesh = calculateFleschScore(
      'This is a simple test page. It explains how search engines read content clearly.',
    );
    expect(flesh.wordCount).toBe(14);
    expect(flesh.score).toBeGreaterThan(50);
  });

  it('audits HTML, headers, JSON-LD, missing alt, and robots/sitemap', () => {
    const report = analyzeSeoPage(
      {
        url: 'https://example.com/',
        finalUrl: 'https://example.com/',
        statusCode: 200,
        headers: {
          'strict-transport-security': 'max-age=31536000',
          'content-security-policy': "default-src 'self'",
        },
        html: `
          <html lang="en">
            <head>
              <title>Example Product Platform for Modern Teams</title>
              <meta name="description" content="Analyze websites quickly with structured HTTP-only SEO audits and JSON-LD validation." />
              <link rel="canonical" href="https://example.com/" />
              <meta property="og:title" content="Example Platform" />
              <script type="application/ld+json">{"@type":"Organization","name":"Example"}</script>
            </head>
            <body>
              <h1>Main Product Heading</h1>
              <h2>Features</h2>
              <p>${'Structured content for clear technical SEO analysis. '.repeat(25)}</p>
              <img src="/a.png" alt="Dashboard" />
              <img src="/b.png" />
              <a href="/pricing">Pricing</a>
              <a href="https://external.org/docs">Docs</a>
            </body>
          </html>
        `,
      },
      {
        robotsTxtUrl: 'https://example.com/robots.txt',
        robotsTxtFound: true,
        robotsTxtBody: 'User-agent: *\nSitemap: https://example.com/sitemap.xml',
        sitemapUrl: 'https://example.com/sitemap.xml',
        sitemapFound: true,
        sitemapBody: '<urlset><url><loc>https://example.com/</loc></url><url><loc>https://example.com/pricing</loc></url></urlset>',
      },
    );

    expect(report.seoScore).toBeGreaterThanOrEqual(90);
    expect(report.h1Count).toBe(1);
    expect(report.imagesTotal).toBe(2);
    expect(report.imagesMissingAlt).toBe(1);
    expect(report.internalLinksCount).toBe(1);
    expect(report.externalLinksCount).toBe(1);
    expect(report.jsonLdTypes).toEqual(['Organization']);
    expect(report.securityHeaders.hsts).toBe(true);
    expect(report.sitemapUrlsCount).toBe(2);
    expect(extractRobotsSitemaps('Sitemap: https://example.com/sitemap.xml')).toEqual([
      'https://example.com/sitemap.xml',
    ]);
    expect(countSitemapUrls('<urlset><url><loc>https://a.com/</loc></url></urlset>')).toBe(1);
  });
});
