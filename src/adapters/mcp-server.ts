import type { Server } from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { countSitemapUrls, extractRobotsSitemaps } from '../domain/seo-analyzer.js';
import { normalizeAuditUrl } from '../domain/seo-schema.js';
import type { SeoSource } from '../ports/seo-source.js';
import type { BillingMeter } from '../shared/billing-meter.js';
import { createMcpHttpServer } from '../shared/mcp-http-server.js';
import { auditSingleUrl, type SeoBillingEvent } from './apify-actor.js';

export interface McpServerDependencies {
  source: SeoSource;
  billing: BillingMeter<SeoBillingEvent>;
}

export function createConfiguredMcpServer(deps: McpServerDependencies): McpServer {
  const server = new McpServer({
    name: 'seo-audit-mcp-server',
    version: '0.1.0',
  });

  server.registerTool(
    'audit_seo_page',
    {
      description:
        'Run a full HTTP-only technical SEO audit on a URL: SERP pixel widths, Flesch readability, headings, canonical, hreflang, OpenGraph, JSON-LD, missing image alt, security headers, robots.txt/sitemap, and 0-100 SEO score.',
      inputSchema: {
        url: z.string().min(1).describe('Target URL or domain (e.g. "https://apify.com")'),
        includeCrawlability: z
          .boolean()
          .optional()
          .describe('Also check robots.txt and sitemap.xml (default true)'),
      },
    },
    async ({ url, includeCrawlability }) => {
      const normalized = normalizeAuditUrl(url);
      const report = await auditSingleUrl(normalized, deps.source, includeCrawlability ?? true);
      // No response at all: report a tool error, not billed. HTTP 4xx/5xx pages are a
      // valid audit result (HTTP_ERROR issue) but are not billed either.
      const unreachable = report.statusCode === null;
      if (report.error === null) {
        await deps.billing.charge('mcp-query', 1);
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(report, null, 2) }],
        ...(unreachable ? { isError: true } : {}),
      };
    },
  );

  server.registerTool(
    'inspect_site_crawlability',
    {
      description:
        'Inspect a website root robots.txt directives, declared Sitemap URLs, and XML sitemap URL count.',
      inputSchema: {
        domainOrUrl: z.string().min(1).describe('Domain or URL (e.g. "apify.com")'),
      },
    },
    async ({ domainOrUrl }) => {
      const origin = new URL(normalizeAuditUrl(domainOrUrl)).origin;
      const data = await deps.source.fetchSiteCrawlability(origin);
      await deps.billing.charge('mcp-query', 1);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                origin,
                robotsTxtUrl: data.robotsTxtUrl,
                robotsTxtFound: data.robotsTxtFound,
                declaredSitemaps: extractRobotsSitemaps(data.robotsTxtBody),
                sitemapUrl: data.sitemapUrl,
                sitemapFound: data.sitemapFound,
                sitemapUrlsCount: data.sitemapFound ? countSitemapUrls(data.sitemapBody) : 0,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.registerTool(
    'compare_seo_pages',
    {
      description:
        'Compare up to 5 URLs side-by-side on SEO score, SERP title/meta pixel widths, word count, headings, JSON-LD, and critical issues.',
      inputSchema: {
        urls: z.array(z.string().min(1)).min(1).max(5).describe('1-5 URLs to compare'),
      },
    },
    async ({ urls }) => {
      const normalized = Array.from(new Set(urls.map(normalizeAuditUrl)));
      const comparisons = [];
      for (const u of normalized) {
        const report = await auditSingleUrl(u, deps.source, false, 20);
        comparisons.push({
          url: report.finalUrl,
          statusCode: report.statusCode,
          error: report.error,
          seoScore: report.seoScore,
          titleLength: report.titleLength,
          titlePixelWidth: report.titlePixelWidth,
          metaDescriptionLength: report.metaDescriptionLength,
          wordCount: report.wordCount,
          fleschReadabilityScore: report.fleschReadabilityScore,
          h1Count: report.h1Count,
          imagesMissingAlt: report.imagesMissingAlt,
          jsonLdTypes: report.jsonLdTypes,
          criticalIssues: report.issues.filter((i) => i.severity === 'critical').length,
        });
      }
      if (comparisons.some((c) => c.error === null)) {
        await deps.billing.charge('mcp-query', 1);
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ count: comparisons.length, pages: comparisons }, null, 2),
          },
        ],
      };
    },
  );

  return server;
}

/**
 * Creates a stateless Streamable HTTP MCP server compatible with Apify Standby mode.
 */
export function createSeoMcpHttpServer(deps: McpServerDependencies): Server {
  return createMcpHttpServer({
    serviceName: 'seo-audit-mcp-server',
    createServer: () => createConfiguredMcpServer(deps),
  });
}
