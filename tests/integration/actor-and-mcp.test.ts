import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runSeoAuditExtraction, type SeoBillingEvent } from '../../src/adapters/apify-actor.js';
import { createSeoMcpHttpServer } from '../../src/adapters/mcp-server.js';
import type { SeoSource } from '../../src/ports/seo-source.js';
import type { BillingMeter } from '../../src/shared/billing-meter.js';

const fakeSource: SeoSource = {
  async fetchPage(url) {
    return {
      url,
      finalUrl: url,
      statusCode: 200,
      headers: { 'strict-transport-security': 'max-age=31536000' },
      html: `<html lang="en"><head><title>Audit Demo Site</title><meta name="description" content="Fast HTTP-only technical SEO audit demo site." /><link rel="canonical" href="${url}" /></head><body><h1>Audit Demo</h1><p>${'Clear SEO copy. '.repeat(20)}</p></body></html>`,
    };
  },
  async fetchSiteCrawlability(origin) {
    return {
      robotsTxtUrl: `${origin}/robots.txt`,
      robotsTxtFound: true,
      robotsTxtBody: `Sitemap: ${origin}/sitemap.xml`,
      sitemapUrl: `${origin}/sitemap.xml`,
      sitemapFound: true,
      sitemapBody: `<urlset><url><loc>${origin}/</loc></url></urlset>`,
    };
  },
};

describe('SEO Audit Actor & Streamable HTTP MCP Server', () => {
  const charges: Array<{ eventName: SeoBillingEvent; count: number }> = [];
  const billing: BillingMeter<SeoBillingEvent> = {
    async charge(eventName, count = 1) {
      charges.push({ eventName, count });
    },
  };

  let baseUrl = '';
  let closeServer: () => Promise<void>;

  beforeAll(async () => {
    const server = createSeoMcpHttpServer({ source: fakeSource, billing });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
    closeServer = () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
  });

  afterAll(async () => {
    await closeServer();
  });

  it('runs batch SEO audit extraction and charges page-audited', async () => {
    charges.length = 0;
    const pushed: unknown[] = [];

    const results = await runSeoAuditExtraction(
      { urls: ['https://example.com/'] },
      { source: fakeSource, billing, pushData: async (items) => void pushed.push(...items) },
    );

    expect(results).toHaveLength(1);
    expect(pushed).toHaveLength(1);
    expect(results[0]?.seoScore).toBeGreaterThanOrEqual(90);
    expect(charges).toEqual([{ eventName: 'page-audited', count: 1 }]);
  });

  it('serves /mcp/.well-known/glama.json and all 3 SEO MCP tools', async () => {
    charges.length = 0;
    delete process.env.GLAMA_CLAIM_TOKEN;
    const glamaMissing = await fetch(`${baseUrl}/mcp/.well-known/glama.json`);
    expect(glamaMissing.status).toBe(404);
    process.env.GLAMA_CLAIM_TOKEN = 'glama_claim_test';
    const glamaRes = await fetch(`${baseUrl}/mcp/.well-known/glama.json`);
    delete process.env.GLAMA_CLAIM_TOKEN;
    expect(glamaRes.status).toBe(200);
    expect(await glamaRes.json()).toMatchObject({ claim: 'glama_claim_test' });

    const client = new Client({ name: 'test-client', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
    await client.connect(transport);

    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual([
      'audit_seo_page',
      'inspect_site_crawlability',
      'compare_seo_pages',
    ]);

    const r1 = await client.callTool({ name: 'audit_seo_page', arguments: { url: 'https://example.com/' } });
    expect(JSON.parse((r1.content as Array<{ type: string; text: string }>)[0]?.text ?? '{}').seoScore).toBeGreaterThanOrEqual(90);

    const r2 = await client.callTool({ name: 'inspect_site_crawlability', arguments: { domainOrUrl: 'example.com' } });
    expect(JSON.parse((r2.content as Array<{ type: string; text: string }>)[0]?.text ?? '{}').sitemapUrlsCount).toBe(1);

    const r3 = await client.callTool({ name: 'compare_seo_pages', arguments: { urls: ['https://example.com/', 'https://apify.com/'] } });
    expect(JSON.parse((r3.content as Array<{ type: string; text: string }>)[0]?.text ?? '{}').count).toBe(2);

    expect(charges).toEqual([
      { eventName: 'mcp-query', count: 1 },
      { eventName: 'mcp-query', count: 1 },
      { eventName: 'mcp-query', count: 1 },
    ]);

    await transport.close();
  });
});
