import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { SeoHttpClient } from '../../src/adapters/seo-http-client.js';

const server = setupServer();

describe('SeoHttpClient', () => {
  beforeAll(() => server.listen());
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('fetches HTML page, robots.txt, and sitemap.xml', async () => {
    server.use(
      http.get('https://seo-demo.com/', () =>
        HttpResponse.html('<html><title>SEO Demo</title><h1>Hello</h1></html>', {
          headers: { 'strict-transport-security': 'max-age=63072000' },
        }),
      ),
      http.get('https://seo-demo.com/robots.txt', () =>
        HttpResponse.text('User-agent: *\nSitemap: https://seo-demo.com/custom-sitemap.xml'),
      ),
      http.get('https://seo-demo.com/custom-sitemap.xml', () =>
        HttpResponse.text('<urlset><url><loc>https://seo-demo.com/</loc></url></urlset>'),
      ),
    );

    const client = new SeoHttpClient();
    const page = await client.fetchPage('https://seo-demo.com/');
    const crawl = await client.fetchSiteCrawlability('https://seo-demo.com');

    expect(page.statusCode).toBe(200);
    expect(page.html).toContain('SEO Demo');
    expect(crawl.robotsTxtFound).toBe(true);
    expect(crawl.sitemapFound).toBe(true);
    expect(crawl.sitemapUrl).toBe('https://seo-demo.com/custom-sitemap.xml');
  });
});
