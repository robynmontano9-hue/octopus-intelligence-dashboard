import { XMLParser } from 'fast-xml-parser';
import { db } from './db.js';
import type { CoverageType, RefreshRunRecord, SentimentLabel } from './types.js';
import { UK_REGIONS } from './ukRegionsData.js';

interface FeedConfig {
  name: string;
  url: string;
  energyFilterRequired?: boolean;
  defaultRegion?: string;
}

export const PUBLIC_FEEDS: FeedConfig[] = [
  {
    name: 'Ofgem (GOV.UK Atom)',
    url: 'https://www.gov.uk/government/organisations/ofgem.atom',
  },
  {
    name: 'DESNZ (GOV.UK Atom)',
    url: 'https://www.gov.uk/government/organisations/department-for-energy-security-and-net-zero.atom',
  },
  {
    name: 'The Guardian — Energy Industry',
    url: 'https://www.theguardian.com/business/energy-industry/rss',
  },
  {
    name: 'Energy Live News',
    url: 'https://www.energylivenews.com/feed/',
  },
  {
    name: 'BBC News — Business (Energy Filtered)',
    url: 'https://feeds.bbci.co.uk/news/business/rss.xml',
    energyFilterRequired: true,
  },
  {
    name: 'Google News UK — Octopus Energy',
    url: 'https://news.google.com/rss/search?q=%22Octopus+Energy%22+UK&hl=en-GB&gl=GB&ceid=GB:en',
  },
  {
    name: 'Google News UK — Major Suppliers',
    url: 'https://news.google.com/rss/search?q=(%22British+Gas%22+OR+%22OVO+Energy%22+OR+%22EDF+Energy%22+OR+%22E.ON+Next%22+OR+%22ScottishPower%22)+UK+energy&hl=en-GB&gl=GB&ceid=GB:en',
  },
  {
    name: 'Google News UK — Bills, Heat Pumps & EVs',
    url: 'https://news.google.com/rss/search?q=(Ofgem+OR+%22energy+bills%22+OR+%22heat+pumps%22+OR+%22smart+meters%22+OR+%22EV+tariff%22)+UK&hl=en-GB&gl=GB&ceid=GB:en',
  },
  {
    name: 'Google News UK — Scotland, Wales & NI Energy',
    url: 'https://news.google.com/rss/search?q=(%22energy+bills%22+OR+%22heat+pump%22+OR+%22wind+farm%22+OR+%22Octopus+Energy%22)+(Scotland+OR+Wales+OR+%22Northern+Ireland%22)&hl=en-GB&gl=GB&ceid=GB:en',
  },
  {
    name: 'Google News UK — North & Midlands Energy',
    url: 'https://news.google.com/rss/search?q=(%22energy+bills%22+OR+%22heat+pump%22+OR+%22renewable+energy%22+OR+%22Octopus+Energy%22)+(Manchester+OR+Yorkshire+OR+Newcastle+OR+Birmingham+OR+Midlands)&hl=en-GB&gl=GB&ceid=GB:en',
  },
  {
    name: 'Google News UK — London & South/East Energy',
    url: 'https://news.google.com/rss/search?q=(%22energy+bills%22+OR+%22heat+pump%22+OR+%22renewable+energy%22+OR+%22Octopus+Energy%22)+(London+OR+Bristol+OR+Cornwall+OR+Norfolk+OR+Sussex)&hl=en-GB&gl=GB&ceid=GB:en',
  },
];

const ENERGY_RELEVANCE_REGEX =
  /\b(energy|ofgem|octopus energy|british gas|ovo energy|edf|e\.on|scottishpower|price cap|electricity|gas bill|energy bill|heat pump|smart meter|tariff|ev charg|electric vehicle|solar|wind farm|net zero|fuel poverty|renewable|standing charge|boiler upgrade|warm home|grid|power bill|desnz)\b/i;

const TOPIC_RULES: Array<{ topic: string; regex: RegExp }> = [
  { topic: 'Energy bills & affordability', regex: /\b(energy bill|gas bill|electricity bill|price cap|affordab|cost of living|standing charge|cheaper bills|household bill|winter bill)\b/i },
  { topic: 'Smart meters', regex: /\b(smart meter|in-home display|half-hourly|meter reading|metering|dumb meter)\b/i },
  { topic: 'Heat pumps', regex: /\b(heat pump|boiler upgrade|clean heat|low-carbon heat|air source|ground source|cosy octopus)\b/i },
  { topic: 'Electric vehicle charging', regex: /\b(electric vehicle|\bev\b|ev charg|charger|intelligent octopus go|vehicle-to-grid|v2g|electroverse)\b/i },
  { topic: 'Renewable energy', regex: /\b(renewable|wind farm|offshore wind|onshore wind|solar|clean energy|clean power|green energy|net zero|battery storage|tidal|nuclear|hydro)\b/i },
  { topic: 'Customer service', regex: /\b(customer service|complaints|which\?|trustpilot|call centre|billing error|ombudsman|customer satisfaction|support team)\b/i },
  { topic: 'Energy tariffs', regex: /\b(tariff|fixed deal|variable rate|tracker|agile|price fix|switching|switch supplier|off-peak|time-of-use|standing charge)\b/i },
  { topic: 'Energy poverty', regex: /\b(fuel poverty|energy poverty|vulnerable|warm home|winter fuel|debt|arrears|prepayment|hardship|low-income|pensioner)\b/i },
  { topic: 'Government energy policy', regex: /\b(ofgem|desnz|government|minister|miliband|parliament|consultation|regulation|regulator|gb energy|great british energy|policy|subsidy|grant|zonal pricing|council)\b/i },
  { topic: 'Consumer trust', regex: /\b(trust|backlash|investigation|fine|penalty|reputation|misleading|transparency|fairness|scandal|award|recommended provider|consumer)\b/i },
];

const COMPETITOR_RULES: Array<{ name: string; regex: RegExp }> = [
  { name: 'British Gas', regex: /\b(british gas|centrica)\b/i },
  { name: 'OVO Energy', regex: /\b(ovo energy|\bovo\b)\b/i },
  { name: 'EDF', regex: /\b(edf energy|\bedf\b)\b/i },
  { name: 'E.ON Next', regex: /\b(e\.on next|\be\.on\b|eon next)\b/i },
  { name: 'ScottishPower', regex: /\b(scottishpower|scottish power)\b/i },
  { name: 'Other UK Suppliers', regex: /\b(utility warehouse|outfox the market|so energy|good energy|ecotricity|fuse energy|sse energy)\b/i },
];

const POSITIVE_WORDS = [
  'cut', 'cuts', 'savings', 'save', 'cheaper', 'drop', 'falls', 'award', 'top', 'best',
  'leads', 'leading', 'boost', 'growth', 'invest', 'investment', 'launch', 'launches',
  'milestone', 'record', 'renewable', 'green', 'clean', 'support', 'grant', 'free',
  'discount', 'recommended', 'praised', 'innovation', 'expand', 'expands', 'cheapest',
  'approval', 'approved', 'backing', 'funding', 'solution', 'refund', 'rebate',
];

const NEGATIVE_WORDS = [
  'rise', 'rises', 'hike', 'surge', 'soar', 'crisis', 'poverty', 'fine', 'fined',
  'penalty', 'fail', 'fails', 'failing', 'faulty', 'broken', 'complaint', 'complaints',
  'warning', 'warn', 'warns', 'risk', 'debt', 'arrears', 'struggling', 'backlash',
  'criticism', 'criticised', 'shortfall', 'delay', 'delayed', 'expensive', 'costly',
  'dispute', 'investigation', 'probe', 'breach', 'unfair', 'anger', 'furious', 'outage',
  'blackout', 'misleading', 'cutbacks', 'squeezed', 'struggle',
];

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
});

function stripHtml(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\s+-\s+[^-]+$/, '') // strip trailing "- Publication" on Google News
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function jaccardSimilarity(a: string, b: string): number {
  const stop = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'amid', 'after', 'will', 'uk', 'energy']);
  const setA = new Set(a.split(' ').filter((w) => w.length > 2 && !stop.has(w)));
  const setB = new Set(b.split(' ').filter((w) => w.length > 2 && !stop.has(w)));
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const w of setA) {
    if (setB.has(w)) inter++;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function scoreSentiment(text: string): { score: number; label: SentimentLabel } {
  const words = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/);
  let pos = 0;
  let neg = 0;
  for (const w of words) {
    if (POSITIVE_WORDS.includes(w)) pos++;
    if (NEGATIVE_WORDS.includes(w)) neg++;
  }
  const total = pos + neg;
  if (total === 0) return { score: 0, label: 'Neutral' };
  const raw = (pos - neg) / Math.max(total, 3);
  const score = Math.max(-1, Math.min(1, Number(raw.toFixed(2))));
  const label: SentimentLabel = score >= 0.16 ? 'Positive' : score <= -0.16 ? 'Negative' : 'Neutral';
  return { score, label };
}

function classifyRegions(text: string, publication: string, defaultRegion?: string): string[] {
  const haystack = `${text} ${publication}`.toLowerCase();
  const matched: string[] = [];
  for (const region of UK_REGIONS) {
    if (region.keywords.some((kw) => haystack.includes(kw))) {
      matched.push(region.displayName);
    }
  }
  if (matched.length === 0) {
    if (defaultRegion) return [defaultRegion];
    return ['UK National'];
  }
  return Array.from(new Set(matched));
}

function classifyTopics(text: string): string[] {
  const matched = TOPIC_RULES.filter((r) => r.regex.test(text)).map((r) => r.topic);
  return matched.length > 0 ? matched : ['Government energy policy'];
}

function classifyCompetitors(text: string): string[] {
  return COMPETITOR_RULES.filter((r) => r.regex.test(text)).map((r) => r.name);
}

function buildExtractiveSummary(title: string, description: string, publication: string, topics: string[], coverageType: CoverageType): string {
  const cleanDesc = stripHtml(description);
  // Google News RSS descriptions often just echo the title + publication name
  const descNorm = normalizeTitle(cleanDesc);
  const titleNorm = normalizeTitle(title);
  const isEcho = !cleanDesc || cleanDesc.length < 45 || jaccardSimilarity(descNorm, titleNorm) > 0.68;

  if (!isEcho) {
    const sentences = cleanDesc.split(/(?<=[.!?])\s+/).filter((s) => s.length > 20);
    const picked = sentences.slice(0, 2).join(' ');
    return picked.length > 280 ? `${picked.slice(0, 277).trim()}...` : picked;
  }

  const angle =
    coverageType === 'direct_octopus'
      ? 'Direct Octopus Energy media coverage'
      : coverageType === 'competitor_focus'
        ? 'UK competitor activity tracked for communications benchmarking'
        : 'Wider UK energy industry/policy development presenting a proactive PR angle';

  return `${angle} reported by ${publication}, focusing on ${topics.slice(0, 2).join(' and ').toLowerCase()}. Open the verified source link for the full original report.`;
}

interface ParsedFeedItem {
  title: string;
  url: string;
  publication: string;
  publishedAt: string;
  description: string;
}

function extractText(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && '#text' in (val as Record<string, unknown>)) {
    return String((val as Record<string, unknown>)['#text'] || '');
  }
  return String(val);
}

async function fetchSingleFeed(feed: FeedConfig): Promise<ParsedFeedItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'OctopusIntelligencePrototype/1.0 (Public RSS Communications Research)',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const parsed = xmlParser.parse(xml);
    const items: ParsedFeedItem[] = [];

    // RSS 2.0 format
    const rssItems = parsed?.rss?.channel?.item;
    if (rssItems) {
      const list = Array.isArray(rssItems) ? rssItems : [rssItems];
      for (const raw of list.slice(0, 22)) {
        const rawTitle = stripHtml(extractText(raw.title));
        const link = extractText(raw.link).trim();
        if (!rawTitle || !link) continue;

        let publication = feed.name.split(' — ')[0];
        let cleanTitle = rawTitle;

        if (raw.source) {
          publication = stripHtml(extractText(raw.source));
          const suffix = ` - ${publication}`;
          if (cleanTitle.endsWith(suffix)) {
            cleanTitle = cleanTitle.slice(0, -suffix.length).trim();
          }
        } else if (feed.url.includes('news.google.com') && cleanTitle.includes(' - ')) {
          const parts = cleanTitle.split(' - ');
          publication = parts.pop()!.trim();
          cleanTitle = parts.join(' - ').trim();
        }

        const pubDate = raw.pubDate ? new Date(String(raw.pubDate)) : new Date();
        const publishedAt = Number.isNaN(pubDate.getTime())
          ? new Date().toISOString()
          : pubDate.toISOString();

        items.push({
          title: cleanTitle,
          url: link,
          publication: publication || feed.name,
          publishedAt,
          description: extractText(raw.description),
        });
      }
    }

    // Atom format (Ofgem / DESNZ GOV.UK)
    const atomEntries = parsed?.feed?.entry;
    if (atomEntries) {
      const list = Array.isArray(atomEntries) ? atomEntries : [atomEntries];
      for (const raw of list.slice(0, 18)) {
        const cleanTitle = stripHtml(extractText(raw.title));
        let link = '';
        if (Array.isArray(raw.link)) {
          const alt = raw.link.find((l: Record<string, string>) => l['@_rel'] === 'alternate') || raw.link[0];
          link = alt?.['@_href'] || '';
        } else if (raw.link && typeof raw.link === 'object') {
          link = (raw.link as Record<string, string>)['@_href'] || '';
        } else if (typeof raw.link === 'string') {
          link = raw.link;
        }
        if (!cleanTitle || !link) continue;

        const dt = new Date(String(raw.updated || raw.published || new Date().toISOString()));
        const publishedAt = Number.isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString();

        items.push({
          title: cleanTitle,
          url: link,
          publication: feed.name.includes('Ofgem') ? 'Ofgem (GOV.UK)' : 'DESNZ (GOV.UK)',
          publishedAt,
          description: extractText(raw.summary || raw.content),
        });
      }
    }

    return items;
  } finally {
    clearTimeout(timeout);
  }
}

let activeRefreshPromise: Promise<RefreshRunRecord> | null = null;

export async function runLiveMediaIngestion(): Promise<RefreshRunRecord> {
  if (activeRefreshPromise) return activeRefreshPromise;
  activeRefreshPromise = executeIngestion().finally(() => {
    activeRefreshPromise = null;
  });
  return activeRefreshPromise;
}

async function executeIngestion(): Promise<RefreshRunRecord> {
  const startedAt = new Date().toISOString();
  let feedsSucceeded = 0;
  let feedsFailed = 0;
  let articlesFetched = 0;
  let articlesAdded = 0;
  let duplicatesMerged = 0;
  const failedFeeds: string[] = [];

  const results = await Promise.allSettled(
    PUBLIC_FEEDS.map(async (feed) => ({
      feed,
      items: await fetchSingleFeed(feed),
    })),
  );

  // Load recent existing titles & canonical URLs for deduplication
  const existingRows = db
    .prepare('SELECT id, canonical_url, title_norm FROM articles ORDER BY id DESC LIMIT 800')
    .all() as Array<{ id: number; canonical_url: string; title_norm: string }>;

  const seenUrls = new Set(existingRows.map((r) => r.canonical_url));
  const existingTitles = existingRows.map((r) => ({ id: Number(r.id), norm: String(r.title_norm) }));

  const insertStmt = db.prepare(`
    INSERT INTO articles (
      canonical_url, title, title_norm, publication, published_at, region,
      regions_json, topics_json, competitors_json, mentions_octopus, coverage_type,
      sentiment_score, sentiment_label, summary, summary_source, source_feed,
      duplicate_count, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const incDupStmt = db.prepare('UPDATE articles SET duplicate_count = duplicate_count + 1 WHERE id = ?');

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.status === 'rejected') {
      feedsFailed++;
      failedFeeds.push(PUBLIC_FEEDS[i].name);
      continue;
    }
    feedsSucceeded++;
    const { feed, items } = r.value;

    for (const item of items) {
      const combined = `${item.title} ${stripHtml(item.description)}`;
      if (feed.energyFilterRequired && !ENERGY_RELEVANCE_REGEX.test(combined)) {
        continue;
      }
      articlesFetched++;

      const canonicalUrl = item.url.split('#')[0].trim();
      if (seenUrls.has(canonicalUrl)) {
        continue;
      }

      const normTitle = normalizeTitle(item.title);
      const dupMatch = existingTitles.find((t) => jaccardSimilarity(t.norm, normTitle) >= 0.62);
      if (dupMatch) {
        incDupStmt.run(dupMatch.id);
        duplicatesMerged++;
        seenUrls.add(canonicalUrl);
        continue;
      }

      const mentionsOctopus = /\boctopus energy\b|\boctopus\b(?=.*(energy|tariff|heat pump|kraken|greg jackson|supplier|smart|ev|bill))/i.test(
        combined,
      );
      const competitors = classifyCompetitors(combined);
      const topics = classifyTopics(combined);
      const regions = classifyRegions(combined, item.publication, feed.defaultRegion);
      const primaryRegion = regions[0];

      const coverageType: CoverageType = mentionsOctopus
        ? 'direct_octopus'
        : competitors.length > 0
          ? 'competitor_focus'
          : 'industry_opportunity';

      const sentiment = scoreSentiment(combined);
      const summary = buildExtractiveSummary(item.title, item.description, item.publication, topics, coverageType);
      const nowIso = new Date().toISOString();

      try {
        const res = insertStmt.run(
          canonicalUrl,
          item.title,
          normTitle,
          item.publication,
          item.publishedAt,
          primaryRegion,
          JSON.stringify(regions),
          JSON.stringify(topics),
          JSON.stringify(competitors),
          mentionsOctopus ? 1 : 0,
          coverageType,
          sentiment.score,
          sentiment.label,
          summary,
          'extractive_nlp',
          feed.name,
          nowIso,
        );
        articlesAdded++;
        seenUrls.add(canonicalUrl);
        existingTitles.push({ id: Number(res.lastInsertRowid), norm: normTitle });
      } catch {
        // Ignore unique constraint collision
      }
    }
  }

  const completedAt = new Date().toISOString();
  const status: RefreshRunRecord['status'] =
    feedsSucceeded === 0 ? 'error' : feedsFailed > 0 ? 'partial' : 'success';
  const notes =
    failedFeeds.length > 0
      ? `Completed with ${feedsFailed} feed timeout(s): ${failedFeeds.join(', ')}`
      : `All ${feedsSucceeded} public RSS/Atom feeds ingested cleanly.`;

  const runRes = db
    .prepare(
      `INSERT INTO refresh_runs (
        started_at, completed_at, status, articles_fetched, articles_added,
        duplicates_merged, feeds_succeeded, feeds_failed, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      startedAt,
      completedAt,
      status,
      articlesFetched,
      articlesAdded,
      duplicatesMerged,
      feedsSucceeded,
      feedsFailed,
      notes,
    );

  return {
    id: Number(runRes.lastInsertRowid),
    started_at: startedAt,
    completed_at: completedAt,
    status,
    articles_fetched: articlesFetched,
    articles_added: articlesAdded,
    duplicates_merged: duplicatesMerged,
    feeds_succeeded: feedsSucceeded,
    feeds_failed: feedsFailed,
    notes,
  };
}
