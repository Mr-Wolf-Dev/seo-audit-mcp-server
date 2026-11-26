import { pathToFileURL } from 'node:url';
import { runActorBatch, type SeoBillingEvent } from './adapters/apify-actor.js';
import { createConfiguredMcpServer, createSeoMcpHttpServer } from './adapters/mcp-server.js';
import { SeoHttpClient } from './adapters/seo-http-client.js';
import { runDualModeActor } from './shared/actor-runner.js';
import { createApifyBillingMeter } from './shared/billing-meter.js';

export async function main(): Promise<void> {
  const source = new SeoHttpClient();
  const billing = createApifyBillingMeter<SeoBillingEvent>();

  await runDualModeActor({
    runBatch: () => runActorBatch(source, billing),
    createMcpServer: () => createSeoMcpHttpServer({ source, billing }),
    createStdioMcpServer: () => createConfiguredMcpServer({ source, billing }),
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
