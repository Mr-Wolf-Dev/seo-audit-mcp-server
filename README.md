# Technical SEO Audit, Sitemap & Headers Analyzer + MCP

[![Glama MCP Server](https://glama.ai/mcp/servers/Mr-Wolf-Dev/seo-audit-mcp-server/badges/score.svg)](https://glama.ai/mcp/servers/Mr-Wolf-Dev/seo-audit-mcp-server)

**Keyless, HTTP-only (< 512 MB RAM) Apify Actor & Streamable HTTP / Stdio MCP Server** for fast, deterministic technical SEO audits without Playwright or headless browsers.

- **Apify Store:** `https://apify.com/mr.wolf/seo-audit-mcp-server`
- **Standby MCP Endpoint:** `https://mr-wolf-1--seo-audit-mcp-server.apify.actor/mcp`
- **Source Code:** `https://github.com/Mr-Wolf-Dev/seo-audit-mcp-server`

## What It Audits

- **Google SERP Pixel Widths (Roboto-Regular):** Exact rendered pixel width for `<title>` (20pt) and `<meta name="description">` (14pt) to prevent SERP truncation.
- **Content & Readability:** Visible word count, Flesch Reading Ease score (0–100), and Soft-404 detection.
- **Technical & Crawlability:** Canonical tags, `meta robots`, `X-Robots-Tag`, `html lang`, `hreflang` count, `H1`/`H2` hierarchy, missing image `alt` counts, internal/external links, `robots.txt` directives, and XML `sitemap.xml` URL counts.
- **Structured Data & Security:** OpenGraph tags, JSON-LD `@type` extraction, HSTS, CSP, `X-Frame-Options`, and `X-Content-Type-Options`.

## MCP Tools

- `audit_seo_page` — Full technical SEO audit + 0–100 score + prioritized issues list.
- `inspect_site_crawlability` — Inspect root `robots.txt` and `sitemap.xml` URL counts.
- `compare_seo_pages` — Compare up to 5 URLs side-by-side.

```json
{
  "mcpServers": {
    "seo-audit": {
      "url": "https://mr-wolf-1--seo-audit-mcp-server.apify.actor/mcp",
      "headers": { "Authorization": "Bearer YOUR_APIFY_API_TOKEN" }
    }
  }
}
```

---

## Quick REST API Call

```bash
curl -X POST "https://api.apify.com/v2/acts/mr.wolf~seo-audit-mcp-server/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Related HTTP-Only MCP Actors by Mr. Wolf

All Actors run HTTP-only (< 512 MB RAM, zero headless browsers) with Pay-Per-Event pricing and Streamable HTTP / Stdio MCP support:

| Actor | Use Case | Apify Store | Source |
| --- | --- | --- | --- |
| **Substack Newsletter Archive & RSS Intel** | Archive posts, authors, reactions, comments, paid/free & RSS fallback | [Apify Store](https://apify.com/mr.wolf/substack-intel-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/substack-intel-mcp-server) |
| **WooCommerce Store Intel & Catalog API** | WordPress themes, 25+ plugins & pixels, payments & Store API pricing | [Apify Store](https://apify.com/mr.wolf/woocommerce-store-intel-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/woocommerce-store-intel-mcp-server) |
| **Shopify Store Intel, Apps & Catalog** | Themes, 28+ apps & pixels, BNPL payments, /products.json | [Apify Store](https://apify.com/mr.wolf/shopify-store-intel-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/shopify-store-intel-mcp-server) |
| **Global KYB Entity, LEI & EU VAT** | GLEIF LEI parent trees, EU VIES VAT, French SIRENE | [Apify Store](https://apify.com/mr.wolf/global-kyb-entity-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/global-kyb-entity-mcp-server) |
| **FDA Recalls, 510(k) & Clinical Trials** | openFDA recalls, 510(k) clearances, ClinicalTrials.gov v2 | [Apify Store](https://apify.com/mr.wolf/pharma-regulatory-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/pharma-regulatory-mcp-server) |
| **SEC EDGAR Filings & XBRL Financials** | 10-K, 10-Q, 8-K, Form 4 & US-GAAP XBRL metrics | [Apify Store](https://apify.com/mr.wolf/sec-edgar-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/sec-edgar-mcp-server) |
| **Tech & Startup Jobs (4 ATS APIs)** | Greenhouse, Lever, Ashby, SmartRecruiters + hiring signals | [Apify Store](https://apify.com/mr.wolf/ats-jobs-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/ats-jobs-mcp-server) |
| **B2B Domain Intel & Email Verifier** | DNS/MX/SPF/DMARC deliverability, tech stack & contacts | [Apify Store](https://apify.com/mr.wolf/domain-intel-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/domain-intel-mcp-server) |
| **EU Public Tenders & Grants (TED Europa)** | European procurement notices by CPV, country & budget | [Apify Store](https://apify.com/mr.wolf/eu-tenders-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/eu-tenders-mcp-server) |
| **SAM.gov US Federal Contracts** | Keyless US federal RFPs, NAICS & contracting officers | [Apify Store](https://apify.com/mr.wolf/us-sam-tenders-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/us-sam-tenders-mcp-server) |
