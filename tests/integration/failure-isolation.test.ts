import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runSeoAuditExtraction, type SeoBillingEvent } from '../../src/adapters/apify-actor.js';
import { createSeoMcpHttpServer } from '../../src/adapters/mcp-server.js';
import { SeoHttpClient } from '../../src/adapters/seo-http-client.js';
import type { SeoAuditReport } from '../../src/domain/seo-schema.js';
import type { BillingMeter } from '../../src/shared/billing-meter.js';

const okHtml = `<html lang="en"><head><title>Healthy Page Title</title><meta name="description" content="A healthy page used to test per-URL failure isolation." /></head><body><h1>Healthy</h1><p>${'Readable SEO copy. '.repeat(30)}</p></body></html>`;

const msw = setupServer(
  http.get('https://ok-site.com/', () => HttpResponse.html(okHtml)),
  http.get('https://ok-site.com/robots.txt', () => HttpResponse.text('User-agent: *')),
  http.get('https://ok-site.com/sitemap.xml', () => HttpResponse.text('<urlset></urlset>')),
  http.get('https://dead-site.com/', () => HttpResponse.error()),
  http.get('https://missing-site.com/', () =>
    HttpResponse.html('<html><title>Not found</title></html>', { status: 404 }),
  ),
  http.get('https://missing-site.com/robots.txt', () => new HttpResponse(null, { status: 404 })),
  http.get('https://missing-site.com/sitemap.xml', () => new HttpResponse(null, { status: 404 })),
);

type TextContent = Array<{ type: string; text: string }>;

describe('per-URL failure isolation', () => {
  const charges: Array<{ eventName: SeoBillingEvent; count: number }> = [];
  const billing: BillingMeter<SeoBillingEvent> = {
    async charge(eventName, count = 1) {
      charges.push({ eventName, count });
    },
  };
  const source = new SeoHttpClient();

  beforeAll(() => msw.listen());
  afterEach(() => msw.resetHandlers());
  afterAll(() => msw.close());
  beforeEach(() => {
    charges.length = 0;
  });

  it('records a network failure as an error item, keeps auditing, and does not charge it', async () => {
    const pushCalls: SeoAuditReport[][] = [];

    const results = await runSeoAuditExtraction(
      { urls: ['https://dead-site.com/', 'https://ok-site.com/'] },
      { source, billing, pushData: async (items) => void pushCalls.push(items) },
    );

    expect(results).toHaveLength(2);
    const [dead, ok] = results;
    expect(dead?.url).toBe('https://dead-site.com/');
    expect(dead?.error).toMatch(/network error/i);
    expect(dead?.statusCode).toBeNull();
    expect(dead?.seoScore).toBeNull();
    expect(dead?.issues).toEqual([]);
    expect(ok?.error).toBeNull();
    expect(ok?.statusCode).toBe(200);
    expect(ok?.seoScore).toBeGreaterThan(0);

    // Pushed and charged one URL at a time, and only the reachable page is billed.
    expect(pushCalls).toEqual([[dead], [ok]]);
    expect(charges).toEqual([{ eventName: 'page-audited', count: 1 }]);
  });

  it('audits an HTTP 4xx page (HTTP_ERROR issue) but flags it with error and does not charge it', async () => {
    const results = await runSeoAuditExtraction(
      { urls: ['https://missing-site.com/'] },
      { source, billing, pushData: async () => {} },
    );

    expect(results).toHaveLength(1);
    const [missing] = results;
    expect(missing?.statusCode).toBe(404);
    expect(missing?.error).toMatch(/HTTP 404/);
    expect(missing?.issues.map((i) => i.code)).toContain('HTTP_ERROR');
    expect(charges).toEqual([]);
  });

  it('keeps reports already pushed when a later step crashes', async () => {
    const pushed: SeoAuditReport[] = [];
    let calls = 0;

    await expect(
      runSeoAuditExtraction(
        { urls: ['https://ok-site.com/', 'https://missing-site.com/'] },
        {
          source,
          billing,
          pushData: async (items) => {
            calls += 1;
            if (calls === 2) throw new Error('storage unavailable');
            pushed.push(...items);
          },
        },
      ),
    ).rejects.toThrow('storage unavailable');

    expect(pushed).toHaveLength(1);
    expect(pushed[0]?.url).toBe('https://ok-site.com/');
    expect(charges).toEqual([{ eventName: 'page-audited', count: 1 }]);
  });

  describe('MCP tools', () => {
    let baseUrl = '';
    let closeServer: () => Promise<void>;

    beforeAll(async () => {
      const server = createSeoMcpHttpServer({ source, billing });
      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => {
          baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
          resolve();
        });
      });
      closeServer = () =>
        new Promise<void>((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve())),
        );
    });
    afterAll(async () => {
      await closeServer();
    });

    it('returns an error result for an unreachable URL without charging, and the server keeps serving', async () => {
      const client = new Client({ name: 'test-client', version: '1.0.0' });
      const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
      await client.connect(transport);

      const failed = await client.callTool({
        name: 'audit_seo_page',
        arguments: { url: 'https://dead-site.com/' },
      });
      expect(failed.isError).toBe(true);
      const failedBody = JSON.parse((failed.content as TextContent)[0]?.text ?? '{}');
      expect(failedBody.url).toBe('https://dead-site.com/');
      expect(failedBody.error).toMatch(/network error/i);
      expect(charges).toEqual([]);

      const compared = await client.callTool({
        name: 'compare_seo_pages',
        arguments: { urls: ['https://dead-site.com/', 'https://ok-site.com/'] },
      });
      const comparedBody = JSON.parse((compared.content as TextContent)[0]?.text ?? '{}');
      expect(comparedBody.count).toBe(2);
      expect(comparedBody.pages[0].error).toMatch(/network error/i);
      expect(comparedBody.pages[1].error).toBeNull();
      expect(comparedBody.pages[1].seoScore).toBeGreaterThan(0);
      expect(charges).toEqual([{ eventName: 'mcp-query', count: 1 }]);

      const ok = await client.callTool({
        name: 'audit_seo_page',
        arguments: { url: 'https://ok-site.com/' },
      });
      expect(ok.isError).toBeFalsy();
      expect(charges).toHaveLength(2);

      await transport.close();
    });
  });
});
