import { createAgent } from '@lucid-agents/core';
import { http } from '@lucid-agents/http';
import { createAgentApp } from '@lucid-agents/hono';
import { payments, paymentsFromEnv } from '@lucid-agents/payments';
import { z } from 'zod';

const NEWS_SOURCES: Record<string, string> = {
  tech: 'https://news.ycombinator.com/rss',
  world: 'https://feeds.bbci.co.uk/news/world/rss.xml',
  business: 'https://feeds.bbci.co.uk/news/business/rss.xml',
  crypto: 'https://cointelegraph.com/rss',
};

async function fetchRSS(url: string, limit = 10): Promise<any[]> {
  const res = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(url)}&count=${limit}`);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.items || []).map((i: any) => ({
    title: i.title,
    link: i.link,
    description: i.description?.replace(/<[^>]*>/g, '').slice(0, 200),
    published: i.pubDate,
  }));
}

const agent = await createAgent({
  name: 'news-headlines-agent',
  version: '1.0.0',
  description: 'Real-time news headlines from tech, world, business, and crypto sources.',
})
  .use(http())
  .use(payments({ config: paymentsFromEnv() }))
  .build();

const { app, addEntrypoint } = await createAgentApp(agent);

addEntrypoint({
  key: 'health',
  description: 'Health check (FREE)',
  input: z.object({}),
  price: { amount: 0 },
  handler: async () => ({ ok: true, version: '1.0.0' }),
});

addEntrypoint({
  key: 'tech',
  description: 'Tech news from Hacker News',
  input: z.object({ limit: z.number().min(1).max(20).default(10) }),
  price: { amount: 1000 },
  handler: async ({ limit }) => ({ source: 'hackernews', headlines: await fetchRSS(NEWS_SOURCES.tech, limit) }),
});

addEntrypoint({
  key: 'world',
  description: 'World news from BBC',
  input: z.object({ limit: z.number().min(1).max(20).default(10) }),
  price: { amount: 1000 },
  handler: async ({ limit }) => ({ source: 'bbc-world', headlines: await fetchRSS(NEWS_SOURCES.world, limit) }),
});

addEntrypoint({
  key: 'business',
  description: 'Business news from BBC',
  input: z.object({ limit: z.number().min(1).max(20).default(10) }),
  price: { amount: 1000 },
  handler: async ({ limit }) => ({ source: 'bbc-business', headlines: await fetchRSS(NEWS_SOURCES.business, limit) }),
});

addEntrypoint({
  key: 'crypto',
  description: 'Crypto news from CoinTelegraph',
  input: z.object({ limit: z.number().min(1).max(20).default(10) }),
  price: { amount: 1000 },
  handler: async ({ limit }) => ({ source: 'cointelegraph', headlines: await fetchRSS(NEWS_SOURCES.crypto, limit) }),
});

addEntrypoint({
  key: 'all',
  description: 'All news categories combined',
  input: z.object({ limit: z.number().min(1).max(10).default(5) }),
  price: { amount: 2000 },
  handler: async ({ limit }) => {
    const [tech, world, business, crypto] = await Promise.all([
      fetchRSS(NEWS_SOURCES.tech, limit),
      fetchRSS(NEWS_SOURCES.world, limit),
      fetchRSS(NEWS_SOURCES.business, limit),
      fetchRSS(NEWS_SOURCES.crypto, limit),
    ]);
    return { tech, world, business, crypto };
  },
});

const port = parseInt(process.env.PORT || '3000');
console.log(`📰 News Headlines Agent on port ${port}`);
export default { port, fetch: app.fetch };
