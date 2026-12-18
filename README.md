# Technical SEO Audit, Sitemap & Headers Analyzer + MCP
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-mr-wolf-dev-seo-audit-mcp-server-99d2b5b0/badge.svg)](https://www.tensorblock.co/mcp/servers/github-mr-wolf-dev-seo-audit-mcp-server-99d2b5b0)


[![Glama MCP Server](https://glama.ai/mcp/servers/Mr-Wolf-Dev/seo-audit-mcp-server/badges/score.svg)](https://glama.ai/mcp/servers/Mr-Wolf-Dev/seo-audit-mcp-server)

Run a **technical SEO audit** on any list of URLs and get one flat JSON report per page: **Google SERP pixel width of title and meta description**, **Flesch readability**, **soft-404 detection**, canonical, `meta robots` / `X-Robots-Tag`, `hreflang`, H1/H2, images without `alt`, internal and external links, **OpenGraph**, **JSON-LD types**, **security headers**, **robots.txt and XML sitemap**, a **0-100 SEO score** and a list of issues with severity. It fetches each page over plain HTTP: no API key, no proxy, no headless browser.

Available as a **batch Apify Actor** (256 MB) and as a **Standby / stdio MCP Server** for AI agents (Claude, Cursor, n8n, Make).

- **Apify Store:** `https://apify.com/mr.wolf/seo-audit-mcp-server`
- **Standby MCP endpoint:** `https://mr-wolf-1--seo-audit-mcp-server.apify.actor/mcp`
- **Source code:** `https://github.com/Mr-Wolf-Dev/seo-audit-mcp-server`

---

## What you can do with it

- **Check titles and descriptions before they truncate in Google:** the Actor estimates the rendered width in pixels, not only the character count.
- **Audit a batch of landing pages** after a release or a migration: HTTP status, redirects (`finalUrl`), canonical, `noindex`, missing H1, thin content, soft 404.
- **Verify on-page markup:** OpenGraph tags, JSON-LD `@type` values, `hreflang` count, `html lang`.
- **Spot missing security headers** (HSTS, CSP, `X-Frame-Options`, `X-Content-Type-Options`).
- **Compare competitor pages** side by side through the MCP tool `compare_seo_pages`.

## What it checks

| Area                 | Output fields                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| HTTP                 | `statusCode`, `finalUrl` (after redirects)                                                                         |
| SERP snippet         | `title`, `titleLength`, `titlePixelWidth`, `metaDescription`, `metaDescriptionLength`, `metaDescriptionPixelWidth` |
| Indexing             | `canonicalUrl`, `robotsMeta`, `xRobotsTag`, `lang`, `hreflangCount`                                                |
| Headings and content | `h1Count`, `h1Texts`, `h2Count`, `wordCount`, `fleschReadabilityScore`, `isSoft404`                                |
| Images and links     | `imagesTotal`, `imagesMissingAlt`, `internalLinksCount`, `externalLinksCount`                                      |
| Markup               | `openGraphTags`, `jsonLdTypes`                                                                                     |
| Security headers     | `securityHeaders.hsts`, `.csp`, `.xFrameOptions`, `.xContentTypeOptions`                                           |
| Crawlability         | `robotsTxtFound`, `sitemapUrlsCount` (when `includeCrawlability` is `true`)                                        |
| Summary              | `seoScore` (0-100), `issues` (`code`, `severity`, `message`)                                                       |

### How the score is computed

Every page starts at 100 and loses points for each issue found (the score never goes below 0):

| Issue code           | Severity | Points               | Condition                                                                                                                   |
| -------------------- | -------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `HTTP_ERROR`         | critical | -40                  | HTTP status 400 or higher                                                                                                   |
| `SOFT_404`           | critical | -20                  | HTTP 200, under 250 words, title or H1 says "page not found", "404 not found", "could not be found" or "pagina non trovata" |
| `TITLE_MISSING`      | critical | -15                  | No `<title>`                                                                                                                |
| `H1_MISSING`         | critical | -10                  | No `<h1>`                                                                                                                   |
| `META_DESC_MISSING`  | warning  | -10                  | No meta description                                                                                                         |
| `IMAGES_MISSING_ALT` | warning  | -2 per image, max -8 | `<img>` without `alt` or with an empty `alt`                                                                                |
| `CANONICAL_MISSING`  | warning  | -6                   | No `rel="canonical"`                                                                                                        |
| `TITLE_TOO_LONG`     | warning  | -5                   | Title wider than 580 px or longer than 65 characters                                                                        |
| `THIN_CONTENT`       | warning  | -5                   | HTTP 200 and fewer than 100 visible words                                                                                   |
| `TITLE_TOO_SHORT`    | warning  | -4                   | Title shorter than 20 characters                                                                                            |
| `MULTIPLE_H1`        | warning  | -4                   | More than one `<h1>`                                                                                                        |
| `META_DESC_TOO_LONG` | warning  | -3                   | Description wider than 985 px or longer than 165 characters                                                                 |
| `HTML_LANG_MISSING`  | info     | -2                   | No `lang` on `<html>`                                                                                                       |
| `HSTS_MISSING`       | info     | -2                   | No `Strict-Transport-Security` header                                                                                       |
| `ROBOTS_TXT_MISSING` | info     | -2                   | No `robots.txt` at the site root (crawlability check only)                                                                  |
| `NOINDEX_DIRECTIVE`  | info     | 0                    | `noindex` in `meta robots` or `X-Robots-Tag`                                                                                |

---

## How to use it

### 1. Run the Actor (batch)

Paste URLs or bare domains (`example.com` becomes `https://example.com/`) and click **Start**. With an empty input the default audits `https://apify.com`. Duplicate URLs are audited once.

**Audit three pages with robots.txt and sitemap**

```json
{
  "urls": ["https://apify.com", "https://apify.com/store", "docs.apify.com"],
  "includeCrawlability": true,
  "maxIssuesPerPage": 50
}
```

**Fast page-only audit (no robots.txt / sitemap requests)**

```json
{
  "urls": ["https://www.mozilla.org/firefox/"],
  "includeCrawlability": false
}
```

### 2. Use it as an MCP server (Standby)

Connect Cursor, Claude Desktop or any Streamable HTTP MCP client to:

```text
https://mr-wolf-1--seo-audit-mcp-server.apify.actor/mcp
```

Authenticate with your Apify token as a Bearer header:

```json
{
  "mcpServers": {
    "seo-audit": {
      "url": "https://mr-wolf-1--seo-audit-mcp-server.apify.actor/mcp",
      "headers": { "Authorization": "Bearer YOUR_APIFY_TOKEN" }
    }
  }
}
```

More client snippets are in [`docs/integrations/mcp-clients.md`](./docs/integrations/mcp-clients.md). The same tools also run locally over stdio with `--stdio` (or `MCP_TRANSPORT=stdio`).

#### Exposed MCP tools

| Tool                        | Arguments                                     | Returns                                                                                                                                                                                                           |
| --------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `audit_seo_page`            | `url`, `includeCrawlability` (default `true`) | The full report described below (up to 50 issues). An unreachable URL returns a tool error (`isError`) with the `error` record.                                                                                   |
| `inspect_site_crawlability` | `domainOrUrl`                                 | `origin`, `robotsTxtUrl`, `robotsTxtFound`, `declaredSitemaps`, `sitemapUrl`, `sitemapFound`, `sitemapUrlsCount`.                                                                                                 |
| `compare_seo_pages`         | `urls` (1 to 5)                               | Per page: `url`, `statusCode`, `error`, `seoScore`, title and description length and pixel width, `wordCount`, `fleschReadabilityScore`, `h1Count`, `imagesMissingAlt`, `jsonLdTypes`, number of critical issues. |

### 3. Automations

- **n8n workflow template:** [`docs/integrations/n8n-workflow.json`](./docs/integrations/n8n-workflow.json)
- **Make.com scenario blueprint:** [`docs/integrations/make-scenario.json`](./docs/integrations/make-scenario.json)

---

## Input parameters

| Field                 | Type       | Default                 | Description                                                                              |
| --------------------- | ---------- | ----------------------- | ---------------------------------------------------------------------------------------- |
| `urls`                | `string[]` | `["https://apify.com"]` | URLs or bare domains to audit. `https://` is added when missing; duplicates are removed. |
| `includeCrawlability` | `boolean`  | `true`                  | Also fetch the site's `robots.txt` and XML sitemap for each audited URL.                 |
| `maxIssuesPerPage`    | `integer`  | `50`                    | Maximum issues listed per page, 1 to 100. The score still counts every issue.            |

---

## Output

One dataset item per audited URL. The **SEO Audit Overview** view shows `finalUrl`, `statusCode`, `seoScore`, `error`, `title`, `titlePixelWidth`, `wordCount`, `h1Count` and `imagesMissingAlt`.

```json
{
  "url": "https://www.mozilla.org/firefox/",
  "finalUrl": "https://www.firefox.com/en-US/",
  "statusCode": 200,
  "seoScore": 87,
  "title": "Firefox: The fast, private browser that keeps you safe — Firefox.com",
  "titleLength": 68,
  "titlePixelWidth": 592,
  "metaDescription": "The independent browser that has your back. Firefox blocks trackers, has a free built-in VPN, puts you in control of AI, and never sells your personal data.",
  "metaDescriptionLength": 156,
  "metaDescriptionPixelWidth": 941,
  "canonicalUrl": "https://www.firefox.com/en-US/",
  "robotsMeta": null,
  "xRobotsTag": null,
  "lang": "en-US",
  "hreflangCount": 20,
  "h1Count": 1,
  "h1Texts": ["Built to protect you, not track you"],
  "h2Count": 24,
  "wordCount": 1383,
  "fleschReadabilityScore": 10.4,
  "isSoft404": false,
  "imagesTotal": 48,
  "imagesMissingAlt": 5,
  "internalLinksCount": 73,
  "externalLinksCount": 66,
  "openGraphTags": {
    "og:type": "website",
    "og:site_name": "Firefox",
    "og:title": "Firefox: The fast, private browser that keeps you safe",
    "og:url": "https://www.firefox.com/en-US/"
  },
  "jsonLdTypes": [],
  "securityHeaders": {
    "hsts": true,
    "csp": true,
    "xFrameOptions": true,
    "xContentTypeOptions": true
  },
  "robotsTxtFound": null,
  "sitemapUrlsCount": null,
  "issues": [
    {
      "code": "TITLE_TOO_LONG",
      "severity": "warning",
      "message": "Title may truncate in Google SERP (68 chars, 592px > 580px)."
    },
    {
      "code": "IMAGES_MISSING_ALT",
      "severity": "warning",
      "message": "5 of 48 images are missing alt attributes."
    }
  ],
  "error": null,
  "auditedAt": "2026-11-29T12:08:46.476Z"
}
```

`openGraphTags` is shortened in this example. `robotsTxtFound` and `sitemapUrlsCount` are `null` because this run used `includeCrawlability: false`; with the check on they are `true`/`false` and a number.

Field notes:

- `titlePixelWidth` / `metaDescriptionPixelWidth`: estimated from Roboto Regular glyph widths at font size 20 (title) and 14 (description).
- `fleschReadabilityScore`: Flesch Reading Ease on the visible body text (scripts and styles removed), clamped to 0-100. Higher is easier to read.
- `isSoft404`: HTTP 200 page whose title or H1 reads like a "not found" page and that has fewer than 250 words.
- `internalLinksCount` / `externalLinksCount`: `<a href>` links on the same host (ignoring `www.`) vs other hosts; anchors, `mailto:` and `tel:` are skipped.
- `error`: `null` for a successful audit. Otherwise it explains why the URL was not billed (see **Error records** below).
- `sitemapUrlsCount`: number of `<loc>` entries in the first sitemap declared in `robots.txt`, or in `/sitemap.xml` when none is declared.

### Error records

Each URL is audited on its own, and its record is saved to the dataset as soon as it is ready, so one bad URL never stops the batch or loses the reports already written. The run still succeeds.

- **No response** (DNS error, connection refused, timeout): the item has `statusCode: null`, `seoScore: null`, empty `issues` and `error` such as `"Network error: getaddrinfo ENOTFOUND example.invalid"`. Page metrics are zeros or `null` because nothing was read.
- **HTTP 4xx/5xx**: the page is still audited and flagged `HTTP_ERROR`, and `error` names the status (for example `"HTTP 404: page not found"` or `"HTTP 403: access blocked by the site"`).

```json
{
  "url": "https://unreachable.example/",
  "finalUrl": "https://unreachable.example/",
  "statusCode": null,
  "seoScore": null,
  "issues": [],
  "error": "Network error: getaddrinfo ENOTFOUND unreachable.example",
  "auditedAt": "2026-11-29T12:08:46.476Z"
}
```

Items with a non-null `error` are **not charged**. Filter them with `error == null` to keep only billed audits.

---

## Pricing (Pay-Per-Event)

| Event               | When it is charged                                                   | FREE plan | BRONZE   | SILVER   | GOLD and above |
| ------------------- | -------------------------------------------------------------------- | --------- | -------- | -------- | -------------- |
| `page-audited`      | Batch mode: once per URL audited with HTTP 2xx/3xx (no `error`).     | $0.005    | $0.0045  | $0.004   | $0.0035        |
| `mcp-query`         | Standby mode: once per MCP tool call with at least one page audited. | $0.005    | $0.0045  | $0.004   | $0.0035        |
| `apify-actor-start` | Once per run, per GB of memory (256 MB default = 1 event).           | $0.00005  | $0.00005 | $0.00005 | $0.00005       |

On the FREE plan, 1,000 audited pages cost $5. Higher Apify subscription tiers get the Store discounts shown above automatically. The robots.txt and sitemap check is included in the page price. URLs that fail (network error or HTTP 4xx/5xx) are saved with an `error` field and not charged.

---

## Limitations

- **Raw HTML only, no JavaScript rendering:** pages are read as the server sends them. Content, titles or JSON-LD injected by client-side JavaScript are not seen, and bot protection pages are audited as they are.
- **One fetch per URL:** each URL is fetched once with a 15-second timeout (10 seconds for `robots.txt` and the sitemap). It is a page audit, not a site crawler: links are counted, not followed.
- **Pixel widths are estimates:** they use fixed Roboto Regular widths for ASCII; other characters use an average width, and wide CJK characters a full em. Google's actual truncation can differ.
- **Flesch score is for English-like text:** the formula and the syllable heuristic are English-based, so scores for other languages are only indicative.
- **robots.txt is checked for presence and `Sitemap:` lines only,** not for `Disallow` rules. For a sitemap index, `sitemapUrlsCount` counts the child sitemaps, not the URLs inside them.
- **JSON-LD:** only top-level `@type` strings are listed (an `@graph` wrapper or an array `@type` is not expanded).

---

## FAQ

**Do I need a proxy or an API key?**
No. The Actor makes plain HTTP requests from Apify's servers with no key.

**Why is my score low on a page that looks fine?**
Look at `issues`: missing canonical (-6), missing meta description (-10) and missing `alt` attributes (up to -8) add up quickly. Each code and its penalty is in the table above.

**Can it audit pages behind a login?**
No. Only publicly reachable URLs.

**Can I audit a whole site?**
Pass the list of URLs you want (for example from your sitemap). The Actor does not discover pages by itself.

**Does `maxIssuesPerPage` change the score?**
No. It only limits how many issues are listed.

---

## Quick REST API call

```bash
curl -X POST "https://api.apify.com/v2/acts/mr.wolf~seo-audit-mcp-server/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"urls": ["https://apify.com"], "includeCrawlability": true}'
```

## Local development

```bash
npm run typecheck && npm run lint && npm test && npm run build
apify run --purge
```

## Related HTTP-Only MCP Actors by Mr. Wolf

All Actors run HTTP-only (< 512 MB RAM, zero headless browsers) with Pay-Per-Event pricing and Streamable HTTP / Stdio MCP support:

| Actor                                          | Use Case                                                              | Apify Store                                                                 | Source                                                                      |
| ---------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Substack Newsletter Archive & RSS Intel**    | Archive posts, authors, reactions, comments, paid/free & RSS fallback | [Apify Store](https://apify.com/mr.wolf/substack-intel-mcp-server)          | [GitHub](https://github.com/Mr-Wolf-Dev/substack-intel-mcp-server)          |
| **WooCommerce Store Intel & Catalog API**      | WordPress themes, 25+ plugins & pixels, payments & Store API pricing  | [Apify Store](https://apify.com/mr.wolf/woocommerce-store-intel-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/woocommerce-store-intel-mcp-server) |
| **Shopify Store Intel, Apps & Catalog**        | Themes, 28+ apps & pixels, BNPL payments, /products.json              | [Apify Store](https://apify.com/mr.wolf/shopify-store-intel-mcp-server)     | [GitHub](https://github.com/Mr-Wolf-Dev/shopify-store-intel-mcp-server)     |
| **EU VAT Validator (VIES) & GLEIF LEI Lookup** | GLEIF LEI parent trees, EU VIES VAT, French SIRENE                    | [Apify Store](https://apify.com/mr.wolf/global-kyb-entity-mcp-server)       | [GitHub](https://github.com/Mr-Wolf-Dev/global-kyb-entity-mcp-server)       |
| **FDA Recalls, 510(k) & Clinical Trials**      | openFDA recalls, 510(k) clearances, ClinicalTrials.gov v2             | [Apify Store](https://apify.com/mr.wolf/pharma-regulatory-mcp-server)       | [GitHub](https://github.com/Mr-Wolf-Dev/pharma-regulatory-mcp-server)       |
| **SEC EDGAR Filings & XBRL Financials**        | 10-K, 10-Q, 8-K, Form 4 & US-GAAP XBRL metrics                        | [Apify Store](https://apify.com/mr.wolf/sec-edgar-mcp-server)               | [GitHub](https://github.com/Mr-Wolf-Dev/sec-edgar-mcp-server)               |
| **Tech & Startup Jobs (4 ATS APIs)**           | Greenhouse, Lever, Ashby, SmartRecruiters + hiring signals            | [Apify Store](https://apify.com/mr.wolf/ats-jobs-mcp-server)                | [GitHub](https://github.com/Mr-Wolf-Dev/ats-jobs-mcp-server)                |
| **B2B Domain Intel & Email Verifier**          | DNS/MX/SPF/DMARC deliverability, tech stack & contacts                | [Apify Store](https://apify.com/mr.wolf/domain-intel-mcp-server)            | [GitHub](https://github.com/Mr-Wolf-Dev/domain-intel-mcp-server)            |
| **EU Public Tenders & Grants (TED Europa)**    | European procurement notices by CPV, country & budget                 | [Apify Store](https://apify.com/mr.wolf/eu-tenders-mcp-server)              | [GitHub](https://github.com/Mr-Wolf-Dev/eu-tenders-mcp-server)              |
| **SAM.gov US Federal Contracts**               | Keyless US federal RFPs, NAICS & contracting officers                 | [Apify Store](https://apify.com/mr.wolf/us-sam-tenders-mcp-server)          | [GitHub](https://github.com/Mr-Wolf-Dev/us-sam-tenders-mcp-server)          |
