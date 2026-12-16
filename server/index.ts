import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { answerStrategyQuestion } from './assistant.js';
import {
  deleteSetting,
  getLatestRefreshRun,
  getSetting,
  listGeoRuns,
  listPublicCitationAudits,
  queryArticles,
  setSetting,
} from './db.js';
import {
  buildContentGapAnalysis,
  ensureIllustrativeGeoSeed,
  generateCampaignOpportunities,
  getIntegrationsStatus,
  runLiveGeoPrompt,
  runLivePublicCitationAudit,
} from './geoEngine.js';
import { PUBLIC_FEEDS, runLiveMediaIngestion } from './ingest.js';
import type { IntegrationStatus } from './types.js';
import { GEO_CORE_PROMPTS, MONITORED_TOPICS, TRACKED_SUPPLIERS, UK_REGIONS } from './ukRegionsData.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Health & metadata
app.get('/api/health', (_req, res) => {
  const latestRun = getLatestRefreshRun();
  const articlesCount = queryArticles({ limit: 1000 }).length;
  res.json({
    ok: true,
    service: 'Octopus Intelligence Backend',
    articlesCount,
    latestRefresh: latestRun,
    autoRefreshSchedule: 'Daily (every 24 hours)',
    nextScheduledRefresh: getSetting('next_scheduled_refresh'),
    integrations: getIntegrationsStatus(),
  });
});

// Overview dashboard metrics
app.get('/api/overview', (req, res) => {
  const days = Number(req.query.days || 0);
  const region = String(req.query.region || 'All');
  const topic = String(req.query.topic || 'All');
  const competitor = String(req.query.competitor || 'All');
  const includeIllustrative = req.query.includeIllustrative === 'true';

  const articles = queryArticles({ days, region, topic, competitor });
  const directOctopus = articles.filter((a) => a.coverage_type === 'direct_octopus');
  const industryOpportunities = articles.filter((a) => a.coverage_type === 'industry_opportunity');
  const competitorFocus = articles.filter((a) => a.coverage_type === 'competitor_focus');
  const negativeRisks = articles.filter((a) => a.sentiment_label === 'Negative');

  const avgSentiment =
    articles.length > 0
      ? Number((articles.reduce((sum, a) => sum + a.sentiment_score, 0) / articles.length).toFixed(2))
      : 0;

  const octopusSentiment =
    directOctopus.length > 0
      ? Number((directOctopus.reduce((sum, a) => sum + a.sentiment_score, 0) / directOctopus.length).toFixed(2))
      : 0;

  // Daily coverage trend (last 14 days with activity)
  const dateBuckets = new Map<string, { date: string; octopus: number; competitors: number; industry: number }>();
  for (const a of articles) {
    const day = a.published_at.slice(0, 10);
    const cur = dateBuckets.get(day) || { date: day, octopus: 0, competitors: 0, industry: 0 };
    if (a.coverage_type === 'direct_octopus') cur.octopus++;
    else if (a.coverage_type === 'competitor_focus') cur.competitors++;
    else cur.industry++;
    dateBuckets.set(day, cur);
  }
  const timeline = Array.from(dateBuckets.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  // Topic distribution
  const topicCounts = MONITORED_TOPICS.map((t) => {
    const matching = articles.filter((a) => a.topics.includes(t));
    return {
      topic: t,
      total: matching.length,
      octopus: matching.filter((a) => a.mentions_octopus).length,
      negative: matching.filter((a) => a.sentiment_label === 'Negative').length,
    };
  }).sort((a, b) => b.total - a.total);

  const geoRuns = listGeoRuns(includeIllustrative);
  const liveGeoRunsCount = geoRuns.filter((g) => g.data_mode === 'live_api').length;
  const geoMentionRate =
    geoRuns.length > 0
      ? Math.round((geoRuns.filter((g) => g.octopus_mentioned).length / geoRuns.length) * 100)
      : null;

  res.json({
    kpis: {
      totalArticles: articles.length,
      directOctopusCount: directOctopus.length,
      competitorFocusCount: competitorFocus.length,
      industryOpportunityCount: industryOpportunities.length,
      negativeRiskCount: negativeRisks.length,
      avgSentiment,
      octopusSentiment,
      geoMentionRate,
      liveGeoRunsCount,
      totalGeoRunsShown: geoRuns.length,
      duplicatesMergedTotal: articles.reduce((sum, a) => sum + Math.max(0, a.duplicate_count - 1), 0),
    },
    timeline,
    topicCounts,
    topRisks: negativeRisks.slice(0, 5),
    topOctopusCoverage: directOctopus.slice(0, 5),
    latestRefresh: getLatestRefreshRun(),
    feedSources: PUBLIC_FEEDS.map((f) => f.name),
  });
});

// Filtered Live Media articles
app.get('/api/articles', (req, res) => {
  const articles = queryArticles({
    region: String(req.query.region || 'All'),
    topic: String(req.query.topic || 'All'),
    competitor: String(req.query.competitor || 'All'),
    coverageType: String(req.query.coverageType || 'All'),
    sentiment: String(req.query.sentiment || 'All'),
    days: Number(req.query.days || 0),
    search: String(req.query.search || ''),
    limit: Number(req.query.limit || 200),
  });

  res.json({
    total: articles.length,
    articles,
    latestRefresh: getLatestRefreshRun(),
  });
});

// UK Regional Intelligence endpoint (maps cleanly onto ONS ITL1 GeoJSON)
app.get('/api/regions', (req, res) => {
  const days = Number(req.query.days || 0);
  const topic = String(req.query.topic || 'All');
  const competitor = String(req.query.competitor || 'All');
  const allArticles = queryArticles({ days, topic, competitor });

  const regions = UK_REGIONS.map((meta) => {
    const matched = allArticles.filter(
      (a) => a.region === meta.displayName || a.regions.includes(meta.displayName),
    );
    const octopusMentions = matched.filter((a) => a.mentions_octopus);
    const competitorMentions = matched.filter((a) => a.competitors.length > 0);
    const affordabilityArticles = matched.filter(
      (a) => a.topics.includes('Energy bills & affordability') || a.topics.includes('Energy poverty'),
    );
    const renewableArticles = matched.filter(
      (a) => a.topics.includes('Renewable energy') || a.topics.includes('Heat pumps') || a.topics.includes('Electric vehicle charging'),
    );
    const avgSentiment =
      matched.length > 0
        ? Number((matched.reduce((sum, a) => sum + a.sentiment_score, 0) / matched.length).toFixed(2))
        : 0;

    // Opportunity score (0–100): high when industry/affordability/renewable debate is active while Octopus mentions are relatively low
    const rawOpp =
      45 +
      Math.min(25, matched.length * 4) +
      Math.min(18, affordabilityArticles.length * 6) +
      (octopusMentions.length === 0 ? 12 : Math.max(0, 10 - octopusMentions.length * 2));
    const opportunityScore = Math.min(98, Math.round(rawOpp));

    // Emerging consumer concerns derived from actual live articles in that region
    const topicFreq = new Map<string, number>();
    for (const a of matched) {
      for (const t of a.topics) {
        topicFreq.set(t, (topicFreq.get(t) || 0) + 1);
      }
    }
    const emergingConcerns =
      topicFreq.size > 0
        ? Array.from(topicFreq.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4)
            .map(([t, c]) => `${t} (${c} live article${c > 1 ? 's' : ''})`)
        : ['Low direct regional media saturation — proactive consumer education whitespace on winter bills & smart tariffs'];

    const recommendedPR = [
      `Pitch a ${meta.displayName}-specific ${affordabilityArticles.length > 0 ? 'bill affordability & Octopus Assist' : 'smart tariff & clean-heat cost'} story to ${meta.localPublications[0].name}.`,
      `Partner with ${meta.communityPartners[0]} to co-author practical local energy guidance tied to ${meta.publicPolicies[0].split('&')[0].trim()}.`,
    ];

    return {
      ...meta,
      metrics: {
        totalCoverage: matched.length,
        octopusMentions: octopusMentions.length,
        competitorMentions: competitorMentions.length,
        affordabilityMentions: affordabilityArticles.length,
        renewableMentions: renewableArticles.length,
        avgSentiment,
        sentimentLabel: avgSentiment >= 0.14 ? 'Positive' : avgSentiment <= -0.14 ? 'Negative' : 'Neutral',
        opportunityScore,
      },
      emergingConcerns,
      recommendedPR,
      recentArticles: matched.slice(0, 8),
    };
  });

  res.json({
    regions,
    nationalArticlesCount: allArticles.filter((a) => a.region === 'UK National').length,
    methodology:
      'Regional Sentiment is the arithmetic mean of lexicon sentiment scores (-1.0 to +1.0) across live articles matched to each ONS ITL1 region. Communications Opportunity Score (0–100) weights active regional energy/affordability news volume against Octopus Energy mention whitespace.',
  });
});

// Competitor Intelligence
app.get('/api/competitors', (req, res) => {
  const days = Number(req.query.days || 0);
  const region = String(req.query.region || 'All');
  const topic = String(req.query.topic || 'All');
  const includeIllustrative = req.query.includeIllustrative === 'true';

  const articles = queryArticles({ days, region, topic });
  const geoRuns = listGeoRuns(includeIllustrative);
  const audits = listPublicCitationAudits();

  const totalSupplierMentions = Math.max(
    1,
    TRACKED_SUPPLIERS.reduce((sum, sup) => {
      const cnt = articles.filter((a) =>
        sup === 'Octopus Energy' ? a.mentions_octopus : a.competitors.includes(sup),
      ).length;
      return sum + cnt;
    }, 0),
  );

  const comparison = TRACKED_SUPPLIERS.map((supplier) => {
    const matched = articles.filter((a) =>
      supplier === 'Octopus Energy' ? a.mentions_octopus : a.competitors.includes(supplier),
    );
    const shareOfVoice = Number(((matched.length / totalSupplierMentions) * 100).toFixed(1));
    const avgSentiment =
      matched.length > 0
        ? Number((matched.reduce((s, a) => s + a.sentiment_score, 0) / matched.length).toFixed(2))
        : 0;

    // AI visibility from GEO runs
    const aiMentions = geoRuns.filter((g) =>
      supplier === 'Octopus Energy' ? g.octopus_mentioned : g.competitors.includes(supplier),
    ).length;
    const aiVisibilityPct = geoRuns.length > 0 ? Math.round((aiMentions / geoRuns.length) * 100) : null;

    // Dominant topics
    const topicMap = new Map<string, number>();
    for (const a of matched) {
      for (const t of a.topics) topicMap.set(t, (topicMap.get(t) || 0) + 1);
    }
    const dominantTopics = Array.from(topicMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([t]) => t);

    const audit = audits.find((a) => a.entity_name === supplier);

    return {
      supplier,
      isOctopus: supplier === 'Octopus Energy',
      mediaMentions: matched.length,
      shareOfVoice,
      avgSentiment,
      sentimentLabel: avgSentiment >= 0.14 ? 'Positive' : avgSentiment <= -0.14 ? 'Negative' : 'Neutral',
      aiVisibilityPct,
      aiRunsCount: geoRuns.length,
      wikipediaBytes: audit?.wikipedia_bytes ?? null,
      govukResultsCount: audit?.govuk_results_count ?? null,
      dominantTopics,
      recentHeadlines: matched.slice(0, 3).map((a) => ({
        title: a.title,
        publication: a.publication,
        url: a.canonical_url,
        published_at: a.published_at,
        sentiment_label: a.sentiment_label,
      })),
    };
  });

  res.json({
    comparison,
    geoModeLabel:
      geoRuns.filter((g) => g.data_mode === 'live_api').length > 0
        ? includeIllustrative
          ? 'Mixed (Live API + Illustrative Benchmark)'
          : 'Verified Live AI API Runs'
        : includeIllustrative
          ? 'Illustrative Demo Benchmark (Not Live AI Output)'
          : 'No Live AI Keys Connected (Media & Public Authority Scores Live)',
    methodology: {
      mediaShareOfVoice:
        'Percentage of all supplier-tagged live articles in the selected window mentioning the brand (articles may mention multiple suppliers).',
      sentimentScoring:
        'Transparent UK energy communications lexicon scoring (-1.0 negative to +1.0 positive) computed across headline and snippet text.',
      aiVisibility:
        'Percentage of stored GEO test responses mentioning the supplier. Strictly separates live API runs from illustrative benchmark mode.',
      publicAuthority:
        'Live byte size and section count retrieved directly from Wikipedia MediaWiki API plus indexed GOV.UK document counts via GOV.UK Search API.',
    },
  });
});

// GEO Analytics & Citation Gaps
app.get('/api/geo', (req, res) => {
  const includeIllustrative = req.query.includeIllustrative === 'true';
  const runs = listGeoRuns(includeIllustrative);
  const liveRuns = runs.filter((r) => r.data_mode === 'live_api');
  const integrations = getIntegrationsStatus();

  const total = runs.length;
  const mentionFreq = total > 0 ? Math.round((runs.filter((r) => r.octopus_mentioned).length / total) * 100) : null;
  const recommendationFreq =
    total > 0 ? Math.round((runs.filter((r) => r.octopus_recommended).length / total) * 100) : null;
  const avgSentiment =
    total > 0 ? Number((runs.reduce((s, r) => s + r.sentiment_score, 0) / total).toFixed(2)) : null;

  // Platform breakdown
  const platforms: Array<'Gemini' | 'OpenAI' | 'Claude' | 'Perplexity'> = ['Gemini', 'OpenAI', 'Claude', 'Perplexity'];
  const platformSummary = platforms.map((p) => {
    const pRuns = runs.filter((r) => r.platform === p);
    const providerKeyMap: Record<typeof p, IntegrationStatus['provider']> = {
      Gemini: 'gemini',
      OpenAI: 'openai',
      Claude: 'anthropic',
      Perplexity: 'perplexity',
    };
    const integ = integrations.find((i) => i.provider === providerKeyMap[p])!;
    return {
      platform: p,
      configured: integ.configured,
      model: integ.model,
      totalRuns: pRuns.length,
      liveRuns: pRuns.filter((r) => r.data_mode === 'live_api').length,
      mentionRate: pRuns.length > 0 ? Math.round((pRuns.filter((r) => r.octopus_mentioned).length / pRuns.length) * 100) : null,
      recommendationRate:
        pRuns.length > 0 ? Math.round((pRuns.filter((r) => r.octopus_recommended).length / pRuns.length) * 100) : null,
      avgSentiment:
        pRuns.length > 0 ? Number((pRuns.reduce((s, r) => s + r.sentiment_score, 0) / pRuns.length).toFixed(2)) : null,
    };
  });

  // Historical visibility over time (grouped by date)
  const trendMap = new Map<string, { date: string; total: number; mentioned: number; recommended: number; liveOnly: boolean }>();
  for (const r of runs) {
    const day = r.tested_at.slice(0, 10);
    const cur = trendMap.get(day) || { date: day, total: 0, mentioned: 0, recommended: 0, liveOnly: true };
    cur.total++;
    if (r.octopus_mentioned) cur.mentioned++;
    if (r.octopus_recommended) cur.recommended++;
    if (r.data_mode !== 'live_api') cur.liveOnly = false;
    trendMap.set(day, cur);
  }
  const visibilityTrend = Array.from(trendMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      mentionRate: Math.round((d.mentioned / d.total) * 100),
      recommendationRate: Math.round((d.recommended / d.total) * 100),
      runs: d.total,
      liveOnly: d.liveOnly,
    }));

  // AI Share of Voice across suppliers in GEO responses
  const geoSovEntities = ['Octopus Energy', 'British Gas', 'OVO Energy', 'EDF', 'E.ON Next', 'ScottishPower'];
  const aiShareOfVoice = geoSovEntities.map((name) => {
    const count = runs.filter((r) =>
      name === 'Octopus Energy' ? r.octopus_mentioned : r.competitors.includes(name),
    ).length;
    return {
      supplier: name,
      mentions: count,
      pct: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });

  const citationGap = buildContentGapAnalysis(includeIllustrative);

  res.json({
    corePrompts: GEO_CORE_PROMPTS,
    integrations,
    summary: {
      totalRuns: total,
      liveRunsCount: liveRuns.length,
      illustrativeRunsCount: runs.length - liveRuns.length,
      mentionFreq,
      recommendationFreq,
      avgSentiment,
    },
    platformSummary,
    visibilityTrend,
    aiShareOfVoice,
    runs,
    citationGap,
  });
});

// Trigger LIVE GEO Prompt Run against a configured provider
app.post('/api/geo/run', async (req, res) => {
  try {
    const { provider, promptId, promptText, topic } = req.body as {
      provider: IntegrationStatus['provider'];
      promptId?: string;
      promptText: string;
      topic?: string;
    };
    if (!provider || !promptText?.trim()) {
      res.status(400).json({ error: 'provider and promptText are required.' });
      return;
    }
    const record = await runLiveGeoPrompt(
      provider,
      promptId || `custom-${Date.now()}`,
      promptText.trim(),
      topic || 'Consumer trust',
    );
    res.json({ ok: true, run: record });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to run live GEO query.' });
  }
});

// Run Live Public Citation Audit (Wikipedia + GOV.UK — Zero-Key)
app.post('/api/citations/audit', async (_req, res) => {
  try {
    const audits = await runLivePublicCitationAudit();
    res.json({ ok: true, audits });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Public citation audit failed.' });
  }
});

// Campaign Opportunity Engine
app.get('/api/campaigns', (req, res) => {
  const region = String(req.query.region || 'All');
  const campaigns = generateCampaignOpportunities(region);
  res.json({
    campaigns,
    provenanceNote:
      'Supporting articles are verified live public reports stored in SQLite. Campaign angles, headlines, and metrics are AI-synthesised strategic recommendations for human editorial review.',
  });
});

// AI Communications Strategy Assistant
app.post('/api/assistant', async (req, res) => {
  try {
    const { question, includeIllustrativeGeo } = req.body as {
      question: string;
      includeIllustrativeGeo?: boolean;
    };
    if (!question || !question.trim()) {
      res.status(400).json({ error: 'Please enter a question.' });
      return;
    }
    const result = await answerStrategyQuestion(question.trim(), Boolean(includeIllustrativeGeo));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Assistant error.' });
  }
});

// Manual Full Refresh (Live RSS + Live Public Citation Audit)
app.post('/api/refresh', async (_req, res) => {
  try {
    const refreshRun = await runLiveMediaIngestion();
    const audits = await runLivePublicCitationAudit();
    const nextRun = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    setSetting('next_scheduled_refresh', nextRun);
    res.json({
      ok: true,
      refreshRun,
      auditsUpdated: audits.length,
      nextScheduledRefresh: nextRun,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Refresh failed.' });
  }
});

// Secure Backend API Key Configuration (keys NEVER echoed back in plaintext)
app.get('/api/settings/integrations', (_req, res) => {
  res.json({ integrations: getIntegrationsStatus() });
});

app.post('/api/settings/integrations', (req, res) => {
  const { provider, apiKey } = req.body as {
    provider: IntegrationStatus['provider'];
    apiKey: string;
  };
  const valid = new Set(['gemini', 'openai', 'anthropic', 'perplexity']);
  if (!valid.has(provider)) {
    res.status(400).json({ error: 'Invalid provider.' });
    return;
  }
  if (!apiKey || !apiKey.trim()) {
    deleteSetting(`api_key_${provider}`);
  } else {
    setSetting(`api_key_${provider}`, apiKey.trim());
  }
  res.json({ ok: true, integrations: getIntegrationsStatus() });
});

// CSV Export (supports live media articles, competitors, or GEO runs)
app.get('/api/export/csv', (req, res) => {
  const type = String(req.query.type || 'articles');
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  if (type === 'geo') {
    const includeIllustrative = req.query.includeIllustrative === 'true';
    const runs = listGeoRuns(includeIllustrative);
    const header = ['Tested At', 'Data Mode', 'Platform', 'Model', 'Prompt', 'Topic', 'Octopus Mentioned', 'Octopus Recommended', 'Sentiment', 'Competitors', 'Citations'];
    const rows = runs.map((r) => [
      r.tested_at,
      r.data_mode,
      r.platform,
      r.model,
      r.prompt_text,
      r.topic,
      r.octopus_mentioned ? 'Yes' : 'No',
      r.octopus_recommended ? 'Yes' : 'No',
      `${r.sentiment_label} (${r.sentiment_score})`,
      r.competitors.join('; '),
      r.citations.map((c) => c.url).join('; '),
    ]);
    const csv = [header, ...rows].map((row) => row.map(esc).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="octopus-intelligence-geo.csv"');
    res.send(csv);
    return;
  }

  const articles = queryArticles({
    region: String(req.query.region || 'All'),
    topic: String(req.query.topic || 'All'),
    competitor: String(req.query.competitor || 'All'),
    days: Number(req.query.days || 0),
  });
  const header = [
    'Published Date',
    'Headline',
    'Publication',
    'Region',
    'Coverage Type',
    'Mentions Octopus',
    'Competitors',
    'Topics',
    'Sentiment',
    'Sentiment Score',
    'Duplicates Merged',
    'Summary',
    'Source URL',
  ];
  const rows = articles.map((a) => [
    a.published_at,
    a.title,
    a.publication,
    a.region,
    a.coverage_type,
    a.mentions_octopus ? 'Yes' : 'No',
    a.competitors.join('; '),
    a.topics.join('; '),
    a.sentiment_label,
    a.sentiment_score,
    Math.max(0, a.duplicate_count - 1),
    a.summary,
    a.canonical_url,
  ]);
  const csv = [header, ...rows].map((row) => row.map(esc).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="octopus-intelligence-media.csv"');
  res.send(csv);
});

// Serve built Vite frontend in production/single-server mode
const DIST_DIR = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

async function bootstrap() {
  ensureIllustrativeGeoSeed();

  const existingArticles = queryArticles({ limit: 5 });
  const existingAudits = listPublicCitationAudits();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Octopus Intelligence server listening on http://localhost:${PORT}`);
  });

  // Initial live ingestion on first boot
  if (existingArticles.length === 0) {
    console.log('Running initial live UK media ingestion...');
    runLiveMediaIngestion()
      .then((r) => console.log(`Initial live ingestion done: +${r.articles_added} articles (${r.duplicates_merged} dupes merged)`))
      .catch((e) => console.error('Initial ingestion error:', e));
  }

  if (existingAudits.length === 0) {
    console.log('Running initial live Wikipedia + GOV.UK public citation audit...');
    runLivePublicCitationAudit()
      .then((a) => console.log(`Initial public citation audit done for ${a.length} suppliers`))
      .catch((e) => console.error('Initial citation audit error:', e));
  }

  // Schedule automatic daily refresh (every 24 hours)
  const nextRun = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  setSetting('next_scheduled_refresh', nextRun);
  setInterval(() => {
    console.log('Executing scheduled daily live media & citation refresh...');
    runLiveMediaIngestion().catch((e) => console.error('Scheduled ingestion error:', e));
    runLivePublicCitationAudit().catch((e) => console.error('Scheduled audit error:', e));
    setSetting('next_scheduled_refresh', new Date(Date.now() + 24 * 3600 * 1000).toISOString());
  }, 24 * 3600 * 1000);
}

bootstrap();
