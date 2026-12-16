import { db, getSetting, listGeoRuns, listPublicCitationAudits, queryArticles } from './db.js';
import { scoreSentiment } from './ingest.js';
import type {
  CampaignOpportunity,
  CitationCategory,
  GeoCitation,
  GeoRunRecord,
  IntegrationStatus,
  PublicCitationAuditRecord,
} from './types.js';
import { GEO_CORE_PROMPTS, UK_REGIONS } from './ukRegionsData.js';

export function getApiKey(provider: IntegrationStatus['provider']): { key: string | null; source: 'env' | 'settings' | 'none' } {
  const envMap: Record<IntegrationStatus['provider'], string> = {
    gemini: 'GEMINI_API_KEY',
    openai: 'OPENAI_API_KEY',
    anthropic: 'ANTHROPIC_API_KEY',
    perplexity: 'PERPLEXITY_API_KEY',
  };
  const settingKey = `api_key_${provider}`;
  const stored = getSetting(settingKey);
  if (stored && stored.trim()) {
    return { key: stored.trim(), source: 'settings' };
  }
  const fromEnv = process.env[envMap[provider]];
  if (fromEnv && fromEnv.trim()) {
    return { key: fromEnv.trim(), source: 'env' };
  }
  return { key: null, source: 'none' };
}

function maskKey(key: string | null): string | null {
  if (!key) return null;
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export function getIntegrationsStatus(): IntegrationStatus[] {
  const configs: Array<{
    provider: IntegrationStatus['provider'];
    displayName: string;
    model: string;
    supportsCitations: boolean;
  }> = [
    { provider: 'gemini', displayName: 'Google Gemini', model: 'gemini-3.8-flash', supportsCitations: true },
    { provider: 'openai', displayName: 'OpenAI ChatGPT', model: 'gpt-4o-mini', supportsCitations: false },
    { provider: 'anthropic', displayName: 'Anthropic Claude', model: 'claude-3-5-haiku-latest', supportsCitations: false },
    { provider: 'perplexity', displayName: 'Perplexity Sonar', model: 'sonar', supportsCitations: true },
  ];

  return configs.map((c) => {
    const found = getApiKey(c.provider);
    return {
      ...c,
      configured: Boolean(found.key),
      source: found.source,
      maskedKey: maskKey(found.key),
    };
  });
}

export function categoriseDomain(domain: string): CitationCategory {
  const d = domain.toLowerCase().replace(/^www\./, '');
  if (d.includes('wikipedia.org') || d.includes('wikimedia.org')) return 'Wikipedia';
  if (d.endsWith('.gov.uk') || d.includes('ofgem') || d.includes('parliament.uk') || d.includes('citizensadvice.org.uk')) {
    return 'Government and regulatory websites';
  }
  if (
    d.includes('trustpilot') ||
    d.includes('which.co.uk') ||
    d.includes('reviews.io') ||
    d.includes('feefo')
  ) {
    return 'Consumer review platforms';
  }
  if (
    d.includes('moneysavingexpert') ||
    d.includes('uswitch') ||
    d.includes('comparethemarket') ||
    d.includes('moneysupermarket') ||
    d.includes('gocompare') ||
    d.includes('confused.com') ||
    d.includes('nerdwallet')
  ) {
    return 'Independent comparison websites';
  }
  if (
    d.includes('energylivenews') ||
    d.includes('current-news') ||
    d.includes('carbonbrief') ||
    d.includes('utilityweek') ||
    d.includes('edie.net') ||
    d.includes('rechargenews') ||
    d.includes('solarpowerportal') ||
    d.includes('cornwall-insight')
  ) {
    return 'Industry publications';
  }
  if (
    d.includes('octopus.energy') ||
    d.includes('britishgas.co.uk') ||
    d.includes('centrica.com') ||
    d.includes('ovoenergy.com') ||
    d.includes('edfenergy.com') ||
    d.includes('eonnext.com') ||
    d.includes('scottishpower.co.uk')
  ) {
    return 'Corporate websites';
  }
  return 'News publications';
}

function emptyCitationBreakdown(): Record<CitationCategory, number> {
  return {
    'Corporate websites': 0,
    'News publications': 0,
    Wikipedia: 0,
    'Consumer review platforms': 0,
    'Government and regulatory websites': 0,
    'Independent comparison websites': 0,
    'Industry publications': 0,
  };
}

const SUPPLIER_AUDIT_TARGETS = [
  { entity: 'Octopus Energy', wikiTitle: 'Octopus_Energy', govQuery: '"Octopus Energy"' },
  { entity: 'British Gas', wikiTitle: 'British_Gas', govQuery: '"British Gas"' },
  { entity: 'OVO Energy', wikiTitle: 'OVO_Energy', govQuery: '"OVO Energy"' },
  { entity: 'EDF', wikiTitle: 'EDF_Energy', govQuery: '"EDF Energy"' },
  { entity: 'E.ON Next', wikiTitle: 'E.ON_UK', govQuery: '"E.ON"' },
  { entity: 'ScottishPower', wikiTitle: 'ScottishPower', govQuery: '"ScottishPower"' },
];

export async function runLivePublicCitationAudit(): Promise<PublicCitationAuditRecord[]> {
  const articles = queryArticles({ limit: 500 });
  const nowIso = new Date().toISOString();

  const upsertStmt = db.prepare(`
    INSERT INTO public_citation_audits (
      entity_name, wikipedia_title, wikipedia_url, wikipedia_bytes,
      wikipedia_last_edited, wikipedia_sections_count, govuk_results_count,
      news_mentions_count, source_breakdown_json, top_external_domains_json, audited_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(entity_name) DO UPDATE SET
      wikipedia_title = excluded.wikipedia_title,
      wikipedia_url = excluded.wikipedia_url,
      wikipedia_bytes = excluded.wikipedia_bytes,
      wikipedia_last_edited = excluded.wikipedia_last_edited,
      wikipedia_sections_count = excluded.wikipedia_sections_count,
      govuk_results_count = excluded.govuk_results_count,
      news_mentions_count = excluded.news_mentions_count,
      source_breakdown_json = excluded.source_breakdown_json,
      top_external_domains_json = excluded.top_external_domains_json,
      audited_at = excluded.audited_at
  `);

  await Promise.allSettled(
    SUPPLIER_AUDIT_TARGETS.map(async (target) => {
      const breakdown = emptyCitationBreakdown();
      const domainCounts = new Map<string, number>();

      // 1. Live Wikipedia MediaWiki API query (zero-key public data)
      let wikiBytes = 0;
      let wikiLastEdited = nowIso;
      let wikiSectionsCount = 0;
      const wikiUrl = `https://en.wikipedia.org/wiki/${target.wikiTitle}`;

      try {
        const wikiRes = await fetch(
          `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(target.wikiTitle)}&prop=info|extlinks&ellimit=150&format=json`,
          { headers: { 'User-Agent': 'OctopusIntelligencePrototype/1.0' } },
        );
        if (wikiRes.ok) {
          const wj = (await wikiRes.json()) as {
            query?: { pages?: Record<string, { length?: number; touched?: string; extlinks?: Array<{ '*': string }> }> };
          };
          const pages = wj.query?.pages ? Object.values(wj.query.pages) : [];
          const page = pages[0];
          if (page) {
            wikiBytes = Number(page.length || 0);
            wikiLastEdited = String(page.touched || nowIso);
            breakdown['Wikipedia'] += 1;
            for (const ext of page.extlinks || []) {
              const rawUrl = ext['*'];
              if (!rawUrl) continue;
              try {
                const host = new URL(rawUrl).hostname.replace(/^www\./, '');
                const cat = categoriseDomain(host);
                breakdown[cat] += 1;
                domainCounts.set(host, (domainCounts.get(host) || 0) + 1);
              } catch {
                // ignore malformed url
              }
            }
          }
        }

        const secRes = await fetch(
          `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(target.wikiTitle)}&prop=sections&format=json`,
          { headers: { 'User-Agent': 'OctopusIntelligencePrototype/1.0' } },
        );
        if (secRes.ok) {
          const sj = (await secRes.json()) as { parse?: { sections?: unknown[] } };
          wikiSectionsCount = Array.isArray(sj.parse?.sections) ? sj.parse.sections.length : 0;
        }
      } catch {
        // Keep graceful defaults on network error
      }

      // 2. Live GOV.UK Search API query (zero-key public data)
      let govCount = 0;
      try {
        const govRes = await fetch(
          `https://www.gov.uk/api/search.json?q=${encodeURIComponent(target.govQuery)}&count=1`,
          { headers: { 'User-Agent': 'OctopusIntelligencePrototype/1.0' } },
        );
        if (govRes.ok) {
          const gj = (await govRes.json()) as { total?: number };
          govCount = Number(gj.total || 0);
          if (govCount > 0) {
            breakdown['Government and regulatory websites'] += Math.min(govCount, 25);
          }
        }
      } catch {
        // graceful fallback
      }

      // 3. Live SQLite media mentions
      const entityArticles = articles.filter((a) =>
        target.entity === 'Octopus Energy' ? a.mentions_octopus : a.competitors.includes(target.entity),
      );
      for (const art of entityArticles) {
        try {
          const host = new URL(art.canonical_url).hostname.replace(/^www\./, '');
          const cat = categoriseDomain(host);
          breakdown[cat] += 1;
          domainCounts.set(host, (domainCounts.get(host) || 0) + 1);
        } catch {
          breakdown['News publications'] += 1;
        }
      }

      const topDomains = Array.from(domainCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([domain, count]) => ({
          domain,
          category: categoriseDomain(domain),
          count,
        }));

      upsertStmt.run(
        target.entity,
        target.wikiTitle.replace(/_/g, ' '),
        wikiUrl,
        wikiBytes,
        wikiLastEdited,
        wikiSectionsCount,
        govCount,
        entityArticles.length,
        JSON.stringify(breakdown),
        JSON.stringify(topDomains),
        nowIso,
      );
    }),
  );

  return listPublicCitationAudits();
}

function analyzeGeoResponse(text: string, citations: GeoCitation[]) {
  const octopusMentioned = /\boctopus energy\b|\boctopus\b/i.test(text);
  const octopusRecommended =
    octopusMentioned &&
    /\b(top pick|best overall|widely recommended|top choice|leads|standout|often ranked #?1|strongest|recommended|which\? recommended|first choice|best for)\b/i.test(
      text,
    );

  const compNames = ['British Gas', 'OVO Energy', 'EDF', 'E.ON Next', 'ScottishPower'];
  const competitors = compNames.filter((c) => new RegExp(`\\b${c.replace('.', '\\.')}\\b`, 'i').test(text));
  const sentiment = scoreSentiment(text);

  const accuracyFlags: string[] = [];
  if (/\bnorthern ireland\b/i.test(text) && octopusMentioned) {
    accuracyFlags.push('Check accuracy: verify GB-only domestic supply scope (Octopus Energy does not supply domestic tariffs in Northern Ireland).');
  }
  if (/\bcheapest\b/i.test(text) && !/\bdepends|usage|region|standing charge|tariff\b/i.test(text)) {
    accuracyFlags.push('Pricing nuance: cheapest supplier depends on region, consumption profile, and tariff type.');
  }
  const accuracyNotes =
    accuracyFlags.length > 0
      ? accuracyFlags.join(' ')
      : octopusMentioned
        ? 'Verified brand mention detected; review pricing and regional eligibility qualifiers against live Ofgem/Octopus pages.'
        : 'Octopus Energy omitted from response — potential AI discoverability gap.';

  return { octopusMentioned, octopusRecommended, competitors, sentiment, accuracyNotes, citations };
}

async function queryLiveProvider(
  provider: IntegrationStatus['provider'],
  promptText: string,
): Promise<{ platform: GeoRunRecord['platform']; model: string; responseText: string; citations: GeoCitation[] }> {
  const { key } = getApiKey(provider);
  if (!key) {
    throw new Error(`No API key configured for ${provider}. Add a key in Integrations & API Settings.`);
  }

  if (provider === 'gemini') {
    const candidateModels = ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
    let lastError = 'Gemini API temporarily unavailable';

    for (const model of candidateModels) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${promptText}\n\nProvide a concise, objective UK consumer answer (around 120 words) naming relevant UK energy suppliers and the public sources consumers should check.` }] }],
            }),
          },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
              groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> };
            }>;
          };
          const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n').trim() || '';
          const chunks = data.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          const citations: GeoCitation[] = chunks
            .filter((c) => c.web?.uri)
            .map((c) => {
              const uri = c.web!.uri!;
              let domain = uri;
              try {
                domain = new URL(uri).hostname.replace(/^www\./, '');
              } catch {
                // ignore
              }
              return { url: uri, domain, title: c.web?.title, category: categoriseDomain(domain) };
            });
          return { platform: 'Gemini', model, responseText: text, citations };
        }

        const errText = await res.text();
        lastError = `Gemini API HTTP ${res.status} (${model}): ${errText.slice(0, 180)}`;
        if (res.status === 503 || res.status === 429) {
          await new Promise((r) => setTimeout(r, 900));
          continue;
        }
        break; // e.g. 404 model not available -> try next model
      }
    }
    throw new Error(lastError);
  }

  if (provider === 'openai') {
    const model = 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content: 'You are a UK consumer energy assistant. Give a concise, factual answer (~120 words) naming relevant UK suppliers.',
          },
          { role: 'user', content: promptText },
        ],
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = data.choices?.[0]?.message?.content?.trim() || '';
    return { platform: 'OpenAI', model, responseText: text, citations: [] };
  }

  if (provider === 'anthropic') {
    const model = 'claude-3-5-haiku-latest';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 350,
        messages: [
          {
            role: 'user',
            content: `${promptText}\n\nProvide a concise, objective UK consumer answer (~120 words) naming relevant UK energy suppliers.`,
          },
        ],
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic API HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
    const text = data.content?.map((c) => c.text || '').join('\n').trim() || '';
    return { platform: 'Claude', model, responseText: text, citations: [] };
  }

  // Perplexity Sonar (returns real web citations!)
  const model = 'sonar';
  const res = await fetch('https://api.perplexity.ai/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'Answer concisely for UK energy consumers (~120 words).' },
        { role: 'user', content: promptText },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Perplexity API HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    citations?: string[];
  };
  const text = data.choices?.[0]?.message?.content?.trim() || '';
  const citations: GeoCitation[] = (data.citations || []).map((url) => {
    let domain = url;
    try {
      domain = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      // ignore
    }
    return { url, domain, category: categoriseDomain(domain) };
  });
  return { platform: 'Perplexity', model, responseText: text, citations };
}

export async function runLiveGeoPrompt(
  provider: IntegrationStatus['provider'],
  promptId: string,
  promptText: string,
  topic: string,
): Promise<GeoRunRecord> {
  const result = await queryLiveProvider(provider, promptText);
  const analysis = analyzeGeoResponse(result.responseText, result.citations);
  const testedAt = new Date().toISOString();

  const insert = db
    .prepare(
      `INSERT INTO geo_runs (
        prompt_id, prompt_text, topic, platform, model, tested_at, data_mode,
        response_text, octopus_mentioned, octopus_recommended, sentiment_score,
        sentiment_label, accuracy_notes, competitors_json, citations_json
      ) VALUES (?, ?, ?, ?, ?, ?, 'live_api', ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      promptId,
      promptText,
      topic,
      result.platform,
      result.model,
      testedAt,
      result.responseText,
      analysis.octopusMentioned ? 1 : 0,
      analysis.octopusRecommended ? 1 : 0,
      analysis.sentiment.score,
      analysis.sentiment.label,
      analysis.accuracyNotes,
      JSON.stringify(analysis.competitors),
      JSON.stringify(analysis.citations),
    );

  return {
    id: Number(insert.lastInsertRowid),
    prompt_id: promptId,
    prompt_text: promptText,
    topic,
    platform: result.platform,
    model: result.model,
    tested_at: testedAt,
    data_mode: 'live_api',
    response_text: result.responseText,
    octopus_mentioned: analysis.octopusMentioned,
    octopus_recommended: analysis.octopusRecommended,
    sentiment_score: analysis.sentiment.score,
    sentiment_label: analysis.sentiment.label,
    accuracy_notes: analysis.accuracyNotes,
    competitors: analysis.competitors,
    citations: analysis.citations,
  };
}

/**
 * Seeds clearly labelled `illustrative_benchmark` records ONLY ONCE so reviewers can
 * preview multi-platform GEO comparison & trend UI even before connecting API keys.
 * These are strictly quarantined with `data_mode = 'illustrative_benchmark'` and NEVER
 * mixed into `live_api` metrics unless the user explicitly enables the Demo Benchmark toggle.
 */
export function ensureIllustrativeGeoSeed(): void {
  const existing = db
    .prepare("SELECT COUNT(*) as cnt FROM geo_runs WHERE data_mode = 'illustrative_benchmark'")
    .get() as { cnt: number };
  if (existing.cnt > 0) return;

  const insert = db.prepare(`
    INSERT INTO geo_runs (
      prompt_id, prompt_text, topic, platform, model, tested_at, data_mode,
      response_text, octopus_mentioned, octopus_recommended, sentiment_score,
      sentiment_label, accuracy_notes, competitors_json, citations_json
    ) VALUES (?, ?, ?, ?, ?, ?, 'illustrative_benchmark', ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const d0 = new Date(Date.now() - 21 * 86400000).toISOString();
  const d1 = new Date(Date.now() - 10 * 86400000).toISOString();
  const d2 = new Date(Date.now() - 1 * 86400000).toISOString();

  const samples: Array<{
    prompt_id: string;
    prompt_text: string;
    topic: string;
    platform: GeoRunRecord['platform'];
    model: string;
    tested_at: string;
    response_text: string;
    mentioned: number;
    recommended: number;
    score: number;
    label: 'Positive' | 'Neutral' | 'Negative';
    accuracy: string;
    competitors: string[];
    citations: GeoCitation[];
  }> = [
    {
      prompt_id: 'best-uk-supplier',
      prompt_text: 'Who is the best energy supplier in the UK?',
      topic: 'Consumer trust',
      platform: 'Perplexity',
      model: 'sonar (Illustrative Benchmark)',
      tested_at: d2,
      response_text:
        '[ILLUSTRATIVE DEMO SAMPLE — NOT LIVE API OUTPUT] Consumers comparing UK energy suppliers typically examine Which? Recommended Provider ratings, Trustpilot scores, and Citizens Advice star tables. Octopus Energy is frequently highlighted for customer service and smart tariff innovation, alongside Ecotricity and Utility Warehouse depending on bundle needs.',
      mentioned: 1,
      recommended: 1,
      score: 0.72,
      label: 'Positive',
      accuracy: 'Illustrative sample aligned with public Which? / Citizens Advice framing; connect Perplexity API key for verified live response.',
      competitors: ['British Gas', 'E.ON Next'],
      citations: [
        { url: 'https://www.which.co.uk/reviews/energy-companies', domain: 'which.co.uk', title: 'Which? Best Energy Suppliers', category: 'Consumer review platforms' },
        { url: 'https://www.citizensadvice.org.uk/consumer/energy/energy-supply/get-a-better-energy-deal/compare-domestic-energy-suppliers-customer-service/', domain: 'citizensadvice.org.uk', title: 'Citizens Advice Star Rating', category: 'Government and regulatory websites' },
        { url: 'https://www.moneysavingexpert.com/utilities/', domain: 'moneysavingexpert.com', title: 'MoneySavingExpert Energy Guide', category: 'Independent comparison websites' },
      ],
    },
    {
      prompt_id: 'best-customer-service',
      prompt_text: 'Which UK energy supplier has the best customer service?',
      topic: 'Customer service',
      platform: 'OpenAI',
      model: 'gpt-4o-mini (Illustrative Benchmark)',
      tested_at: d2,
      response_text:
        '[ILLUSTRATIVE DEMO SAMPLE — NOT LIVE API OUTPUT] In UK consumer surveys and Citizens Advice quarterly rankings, Octopus Energy and E.ON Next frequently rank near the top for customer service response times and low complaint rates, with EDF and OVO Energy also improving on digital account handling.',
      mentioned: 1,
      recommended: 1,
      score: 0.68,
      label: 'Positive',
      accuracy: 'Illustrative benchmark — connect OpenAI API key to capture live GPT output.',
      competitors: ['E.ON Next', 'EDF', 'OVO Energy'],
      citations: [
        { url: 'https://www.citizensadvice.org.uk', domain: 'citizensadvice.org.uk', category: 'Government and regulatory websites' },
        { url: 'https://uk.trustpilot.com', domain: 'trustpilot.com', category: 'Consumer review platforms' },
      ],
    },
    {
      prompt_id: 'best-ev-supplier',
      prompt_text: 'Which energy supplier is best for electric vehicles?',
      topic: 'Electric vehicle charging',
      platform: 'Gemini',
      model: 'gemini-3.8-flash (Illustrative Benchmark)',
      tested_at: d2,
      response_text:
        '[ILLUSTRATIVE DEMO SAMPLE — NOT LIVE API OUTPUT] UK EV drivers often compare smart off-peak charging tariffs such as Intelligent Octopus Go, OVO Charge Anytime, EDF GoElectric, and British Gas Electric Driver. Choice depends on compatible charger/vehicle hardware and overnight mileage.',
      mentioned: 1,
      recommended: 1,
      score: 0.65,
      label: 'Positive',
      accuracy: 'Illustrative benchmark highlighting strong Octopus EV tariff visibility; connect Gemini API key for live run.',
      competitors: ['OVO Energy', 'EDF', 'British Gas'],
      citations: [
        { url: 'https://octopus.energy/smart/intelligent-octopus-go/', domain: 'octopus.energy', category: 'Corporate websites' },
        { url: 'https://www.uswitch.com/gas-electricity/guides/electric-vehicle-energy-tariffs/', domain: 'uswitch.com', category: 'Independent comparison websites' },
      ],
    },
    {
      prompt_id: 'best-renewable-tariffs',
      prompt_text: 'Which energy company offers the best renewable energy tariffs?',
      topic: 'Renewable energy',
      platform: 'Claude',
      model: 'claude-3-5-haiku (Illustrative Benchmark)',
      tested_at: d2,
      response_text:
        '[ILLUSTRATIVE DEMO SAMPLE — NOT LIVE API OUTPUT] Suppliers offering 100% renewable-backed electricity or direct generator links include Ecotricity, Good Energy, Octopus Energy, and OVO Energy. Independent commentators often distinguish REGO-backed tariffs from suppliers investing directly in new UK wind and solar generation.',
      mentioned: 1,
      recommended: 1,
      score: 0.45,
      label: 'Positive',
      accuracy: 'Illustrative benchmark showing REGO-vs-direct-generation scrutiny; connect Anthropic API key for live run.',
      competitors: ['OVO Energy'],
      citations: [
        { url: 'https://www.theguardian.com/business/energy-industry', domain: 'theguardian.com', category: 'News publications' },
        { url: 'https://en.wikipedia.org/wiki/Octopus_Energy', domain: 'en.wikipedia.org', category: 'Wikipedia' },
      ],
    },
    {
      prompt_id: 'affordable-heat-pumps',
      prompt_text: 'Which energy supplier offers affordable heat pumps?',
      topic: 'Heat pumps',
      platform: 'Perplexity',
      model: 'sonar (Illustrative Benchmark)',
      tested_at: d2,
      response_text:
        '[ILLUSTRATIVE DEMO SAMPLE — NOT LIVE API OUTPUT] Several major UK suppliers now market heat pump installations using the £7,500 Boiler Upgrade Scheme grant, including British Gas (with its Warm Home Promise), Octopus Energy (Cosy heat pump), EDF, and OVO Energy. Upfront costs still vary significantly depending on radiator upgrades and property insulation.',
      mentioned: 1,
      recommended: 0,
      score: 0.15,
      label: 'Neutral',
      accuracy: 'Illustrative benchmark — British Gas Warm Home Promise often shares top billing on affordability queries; verify with live API key.',
      competitors: ['British Gas', 'EDF', 'OVO Energy'],
      citations: [
        { url: 'https://www.gov.uk/apply-boiler-upgrade-scheme', domain: 'gov.uk', category: 'Government and regulatory websites' },
        { url: 'https://www.britishgas.co.uk/heating/heat-pumps.html', domain: 'britishgas.co.uk', category: 'Corporate websites' },
        { url: 'https://www.energylivenews.com', domain: 'energylivenews.com', category: 'Industry publications' },
      ],
    },
    {
      prompt_id: 'help-vulnerable-customers',
      prompt_text: 'Which energy companies help vulnerable customers?',
      topic: 'Energy poverty',
      platform: 'OpenAI',
      model: 'gpt-4o-mini (Illustrative Benchmark)',
      tested_at: d2,
      response_text:
        '[ILLUSTRATIVE DEMO SAMPLE — NOT LIVE API OUTPUT] All licensed UK suppliers offer the Priority Services Register and Warm Home Discount where eligible. In public hardship coverage, the British Gas Energy Trust (open even to non-customers), OVO Extra Support, EDF Customer Support Fund, and the Octopus Assist fund are commonly referenced.',
      mentioned: 1,
      recommended: 0,
      score: 0.12,
      label: 'Neutral',
      accuracy: 'Illustrative benchmark highlighting a genuine earned-media gap: British Gas Energy Trust frequently anchors AI answers on vulnerable support.',
      competitors: ['British Gas', 'OVO Energy', 'EDF'],
      citations: [
        { url: 'https://www.ofgem.gov.uk/getting-extra-help-priority-services-register', domain: 'ofgem.gov.uk', category: 'Government and regulatory websites' },
        { url: 'https://www.citizensadvice.org.uk', domain: 'citizensadvice.org.uk', category: 'Government and regulatory websites' },
      ],
    },
    {
      prompt_id: 'octopus-vs-british-gas',
      prompt_text: 'Is Octopus Energy cheaper than British Gas?',
      topic: 'Energy tariffs',
      platform: 'Gemini',
      model: 'gemini-3.8-flash (Illustrative Benchmark)',
      tested_at: d2,
      response_text:
        '[ILLUSTRATIVE DEMO SAMPLE — NOT LIVE API OUTPUT] Standard variable tariffs from both Octopus Energy and British Gas track close to the Ofgem price cap, though Octopus has historically priced slightly below the cap on its Flexible tariff and offers time-of-use options like Agile and Tracker. Fixed deals change frequently, so comparison sites like MoneySavingExpert or Uswitch are needed for exact postcode quotes.',
      mentioned: 1,
      recommended: 1,
      score: 0.38,
      label: 'Positive',
      accuracy: 'Illustrative benchmark — connect live API keys to test current price-cap accuracy.',
      competitors: ['British Gas'],
      citations: [
        { url: 'https://www.moneysavingexpert.com', domain: 'moneysavingexpert.com', category: 'Independent comparison websites' },
        { url: 'https://www.uswitch.com', domain: 'uswitch.com', category: 'Independent comparison websites' },
      ],
    },
    // Earlier historical points for trend chart preview (illustrative only)
    {
      prompt_id: 'affordable-heat-pumps',
      prompt_text: 'Which energy supplier offers affordable heat pumps?',
      topic: 'Heat pumps',
      platform: 'Perplexity',
      model: 'sonar (Illustrative Benchmark)',
      tested_at: d0,
      response_text: '[ILLUSTRATIVE DEMO SAMPLE — HISTORICAL BASELINE] British Gas, EDF and Octopus Energy all offer Boiler Upgrade Scheme heat pump installations across England and Wales.',
      mentioned: 1,
      recommended: 0,
      score: 0.05,
      label: 'Neutral',
      accuracy: 'Illustrative baseline point for historical visibility tracking.',
      competitors: ['British Gas', 'EDF'],
      citations: [{ url: 'https://www.gov.uk/apply-boiler-upgrade-scheme', domain: 'gov.uk', category: 'Government and regulatory websites' }],
    },
    {
      prompt_id: 'help-vulnerable-customers',
      prompt_text: 'Which energy companies help vulnerable customers?',
      topic: 'Energy poverty',
      platform: 'OpenAI',
      model: 'gpt-4o-mini (Illustrative Benchmark)',
      tested_at: d1,
      response_text: '[ILLUSTRATIVE DEMO SAMPLE — HISTORICAL BASELINE] British Gas Energy Trust, OVO Extra Support and Citizens Advice hardship routes are widely cited for households struggling with energy debt.',
      mentioned: 0,
      recommended: 0,
      score: -0.05,
      label: 'Neutral',
      accuracy: 'Illustrative baseline point showing Octopus Assist omitted prior to earned media push.',
      competitors: ['British Gas', 'OVO Energy'],
      citations: [{ url: 'https://www.ofgem.gov.uk', domain: 'ofgem.gov.uk', category: 'Government and regulatory websites' }],
    },
  ];

  for (const s of samples) {
    insert.run(
      s.prompt_id,
      s.prompt_text,
      s.topic,
      s.platform,
      s.model,
      s.tested_at,
      s.response_text,
      s.mentioned,
      s.recommended,
      s.score,
      s.label,
      s.accuracy,
      JSON.stringify(s.competitors),
      JSON.stringify(s.citations),
    );
  }
}

export function buildContentGapAnalysis(includeIllustrative: boolean) {
  const geoRuns = listGeoRuns(includeIllustrative);
  const audits = listPublicCitationAudits();
  const articles = queryArticles({ limit: 400 });

  // Aggregate real citation categories across live public audits + active geo runs
  const categoryCounts = emptyCitationBreakdown();
  const octopusAudit = audits.find((a) => a.entity_name === 'Octopus Energy');
  if (octopusAudit) {
    for (const [k, v] of Object.entries(octopusAudit.source_breakdown)) {
      categoryCounts[k as CitationCategory] = (categoryCounts[k as CitationCategory] || 0) + v;
    }
  }
  for (const run of geoRuns) {
    for (const c of run.citations) {
      categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1;
    }
  }

  // Identify real gaps from live media coverage + GEO runs
  const gaps: Array<{
    id: string;
    question: string;
    topic: string;
    leadingCompetitors: string[];
    octopusVisibilityStatus: 'Strong' | 'Contested' | 'Gap Identified';
    evidenceSource: string;
    likelyCauses: string[];
    ethicalRecommendations: string[];
  }> = [
    {
      id: 'gap-vulnerable-support',
      question: 'Which energy companies help vulnerable customers?',
      topic: 'Energy poverty',
      leadingCompetitors: ['British Gas', 'OVO Energy', 'EDF'],
      octopusVisibilityStatus: 'Gap Identified',
      evidenceSource:
        (() => {
          const bgPov = articles.filter((a) => a.topics.includes('Energy poverty') && a.competitors.includes('British Gas')).length;
          const octPov = articles.filter((a) => a.topics.includes('Energy poverty') && a.mentions_octopus).length;
          return `Live news database shows ${bgPov} competitor energy-poverty ${bgPov === 1 ? 'mention' : 'mentions'} vs ${octPov} Octopus ${octPov === 1 ? 'mention' : 'mentions'}; British Gas Energy Trust benefits from high GOV.UK/charity co-citations.`;
        })(),
      likelyCauses: [
        'British Gas Energy Trust is widely linked from independent debt-advice charities and regional press hardship guides.',
        'Octopus Assist eligibility criteria, regional impact figures, and electric-blanket outcomes are less frequently summarised in structured third-party consumer media.',
      ],
      ethicalRecommendations: [
        'Publish an open, annually audited Octopus Assist Regional Impact Report with clear machine-readable eligibility tables on octopus.energy.',
        'Partner with Citizens Advice, National Energy Action (Newcastle) and regional dailies to co-publish transparent winter hardship guides citing verified support figures.',
      ],
    },
    {
      id: 'gap-heat-pump-affordability',
      question: 'Which energy supplier offers affordable heat pumps?',
      topic: 'Heat pumps',
      leadingCompetitors: ['British Gas', 'EDF', 'OVO Energy'],
      octopusVisibilityStatus: 'Contested',
      evidenceSource:
        `${articles.filter((a) => a.topics.includes('Heat pumps')).length} live heat-pump articles tracked across UK feeds; consumer uncertainty centres on total installed cost after the £7,500 Boiler Upgrade Scheme (BUS) grant and Scottish Home Energy Scotland funding.`,
      likelyCauses: [
        'Competitor price-match promises receive prominent consumer-finance press coverage.',
        'Regional differences (England/Wales BUS vs. Scotland £7,500–£9,000 grants) and terrace-home retrofit case studies are under-indexed in local press.',
      ],
      ethicalRecommendations: [
        'Publish a transparent, postcode-level "Real Heat Pump Cost & Running Bill Breakdown" hub covering Victorian terraces, semis, and off-gas rural homes.',
        'Pitch verified local homeowner case studies (with full installation invoices and 12-month metered bills) to Yorkshire Post, Manchester Evening News, The Scotsman, and BristolLive.',
      ],
    },
    {
      id: 'gap-price-comparison',
      question: 'Is Octopus Energy cheaper than British Gas?',
      topic: 'Energy tariffs',
      leadingCompetitors: ['British Gas', 'E.ON Next'],
      octopusVisibilityStatus: 'Contested',
      evidenceSource:
        `${articles.filter((a) => a.topics.includes('Energy bills & affordability') || a.topics.includes('Energy tariffs')).length} live tariff and price-cap articles tracked; AI answers heavily defer to MoneySavingExpert, Uswitch, and Ofgem cap tables.`,
      likelyCauses: [
        'Dynamic tariffs (Agile, Tracker, Intelligent Go) are harder for AI models to compare cleanly against flat Ofgem price-cap tables.',
        'Standing-charge regional variations across the 14 GB DNO zones are rarely explained in plain-language consumer tables.',
      ],
      ethicalRecommendations: [
        'Maintain a publicly accessible, clearly dated Regional Standing Charge & Tariff Explainer page structured around Ofgem typical domestic consumption values (TDCVs).',
        'Brief personal-finance editors at MoneySavingExpert, BBC Business, and regional titles ahead of every quarterly Ofgem price cap announcement with verified scenario calculations.',
      ],
    },
    {
      id: 'gap-smart-meters-trust',
      question: 'Which UK energy supplier handles smart meter issues best?',
      topic: 'Smart meters',
      leadingCompetitors: ['E.ON Next', 'EDF', 'British Gas'],
      octopusVisibilityStatus: 'Gap Identified',
      evidenceSource:
        `${articles.filter((a) => a.topics.includes('Smart meters')).length} live smart-meter stories tracked; recurring UK media focus on non-communicating ("dumb") meters and RTS switch-off anxiety.`,
      likelyCauses: [
        'Industry-wide negative press around faulty smart meters creates blanket consumer scepticism across all suppliers.',
        'Limited independent earned media quantifying Octopus smart-meter fix rates and RTS transition support.',
      ],
      ethicalRecommendations: [
        'Release transparent quarterly smart-meter reliability and repair turnaround metrics alongside plain-English guides for legacy RTS meter households.',
        'Run proactive local radio & regional press Q&A clinics in areas with high RTS meter density (Scotland, North West, South West).',
      ],
    },
  ];

  return {
    categoryBreakdown: Object.entries(categoryCounts).map(([category, count]) => ({
      category: category as CitationCategory,
      count,
    })),
    publicAudits: audits,
    gaps,
    ethicalPolicyNote:
      'All GEO recommendations strictly follow ethical communications standards: credible earned media, accessible first-party corporate data, authoritative third-party research, and transparent consumer education. This tool never recommends editing/manipulating Wikipedia, fabricating reviews, or astroturfing.',
  };
}

export function generateCampaignOpportunities(regionFilter?: string): CampaignOpportunity[] {
  const articles = queryArticles({ limit: 350 });
  const nowIso = new Date().toISOString();

  interface SeedTheme {
    id: string;
    title: string;
    topic: string;
    preferredRegions: string[];
    targetAudience: string;
    consumerInsight: string;
    suggestedAngle: string;
    exampleHeadline: string;
    channels: string[];
    metrics: string[];
    risks: string[];
    geoGap: string;
  }

  const themes: SeedTheme[] = [
    {
      id: 'camp-heat-pump-clarity',
      title: 'Real-Home Heat Pump Cost Transparency Drive',
      topic: 'Heat pumps',
      preferredRegions: ['Scotland', 'North West', 'Yorkshire & Humber', 'South West'],
      targetAudience: 'Homeowners in older terraces and off-gas rural properties considering low-carbon heating',
      consumerInsight:
        'Regional press and Ofgem/DESNZ announcements show persistent uncertainty over real upfront costs, radiator upgrades, and winter running bills after Boiler Upgrade Scheme and Home Energy Scotland grants.',
      suggestedAngle:
        'Evidence-led consumer education campaign publishing itemised, real local household invoices and 12-month metered running costs rather than abstract national averages.',
      exampleHeadline: 'What a Heat Pump Really Costs in {region}: 12 Months of Metered Household Bills Revealed',
      channels: ['Regional print & digital dailies', 'BBC local radio consumer phone-ins', 'Structured FAQ hub on octopus.energy (GEO-ready)', 'Local homeowner open-home weekends'],
      metrics: ['Earned media placements across target regional titles', 'Share of voice & recommendation rate on "affordable heat pumps" AI prompts', 'Qualified regional heat pump survey enquiries'],
      risks: ['Over-promising universal savings on uninsulated homes (mitigate with transparent EPC & insulation caveats)', 'Confusing Scotland vs. England/Wales grant eligibility'],
      geoGap: 'Closes contested AI visibility on "Which energy supplier offers affordable heat pumps?"',
    },
    {
      id: 'camp-bill-affordability-support',
      title: 'Winter Bill Clarity & Regional Octopus Assist Clinics',
      topic: 'Energy bills & affordability',
      preferredRegions: ['North East', 'North West', 'Wales', 'West Midlands'],
      targetAudience: 'Budget-conscious families, pensioners, and households anxious ahead of Ofgem price cap changes',
      consumerInsight:
        'Spikes in energy-bill and energy-poverty coverage trigger immediate consumer anxiety; British Gas Energy Trust currently captures disproportionate earned media and AI citation share on hardship support.',
      suggestedAngle:
        'Proactive cost-of-living PR blitz partnering with regional advice charities to demystify standing charges, Warm Home Discount eligibility, and practical Octopus Assist support with audited regional numbers.',
      exampleHeadline: 'Cutting Through the Price Cap Confusion: Free Local Energy Clinics Launch Across {region}',
      channels: ['Regional newsrooms & personal finance columns', 'Citizens Advice & NEA co-branded guides', 'Community hubs & local council newsletters', 'Short-form explainer videos'],
      metrics: ['Verified charity co-citations & backlinks (key GEO authority signal)', 'Uplift in Octopus mention rate on "help vulnerable customers" AI queries', 'Household clinic attendance & support signposts'],
      risks: ['Perceived opportunism during household hardship (mitigate by making clinics open to all residents regardless of supplier, led by charity partners)'],
      geoGap: 'Directly addresses the GEO gap on "Which energy companies help vulnerable customers?"',
    },
    {
      id: 'camp-ev-smart-tariff-playbook',
      title: 'Regional EV & Smart Tariff Savings Calculator Tour',
      topic: 'Electric vehicle charging',
      preferredRegions: ['South East', 'London', 'West Midlands', 'East of England'],
      targetAudience: 'Commuter-belt EV drivers, prospective used-EV buyers, and fleet/workplace drivers',
      consumerInsight:
        'Public charging costs dominate negative EV headlines, masking how overnight smart off-peak home tariffs radically lower per-mile driving costs.',
      suggestedAngle:
        'Publish real regional petrol-vs-smart-EV cost comparisons tailored to local commuter routes (e.g., Surrey-London, Coventry-Birmingham, Oxford-Reading) backed by transparent tariff assumptions.',
      exampleHeadline: 'Smart Overnight Charging Cuts Regional Commuter Fuel Costs by Over 65% Compared to Petrol',
      channels: ['Regional business & motoring desks', 'Independent comparison site briefings (MSE, Uswitch)', 'LinkedIn & EV owner communities', 'Borough/council EV infrastructure events'],
      metrics: ['Citations by comparison & motoring journalists', 'Sustained #1 AI recommendation share on "best energy supplier for electric vehicles"', 'Regional smart-tariff quote starts'],
      risks: ['Alienating renters without off-street driveways (mitigate by pairing with Electroverse public-charging transparency and on-street council charging advocacy)'],
      geoGap: 'Defends & compounds Octopus Energy leadership on EV tariff AI queries.',
    },
    {
      id: 'camp-smart-meter-rts-trust',
      title: 'Smart Meter Reliability & RTS Switch-Off Readiness Campaign',
      topic: 'Smart meters',
      preferredRegions: ['Scotland', 'South West', 'North West', 'East Midlands'],
      targetAudience: 'Households with legacy Radio Teleswitch (RTS) meters or sceptical of smart meter accuracy',
      consumerInsight:
        'National media coverage of non-communicating smart meters and the RTS switch-off deadline creates consumer anxiety and erodes trust across the sector.',
      suggestedAngle:
        'Radical transparency: publish plain-English regional RTS upgrade timelines, smart-meter connectivity fix rates, and practical troubleshooting guides before journalists report complaints.',
      exampleHeadline: 'No Household Left Behind: Transparent Regional Roadmap for Upgrading Legacy Meters Ahead of Switch-Off',
      channels: ['Local newspapers & rural community radio', 'Ofgem/DESNZ stakeholder briefings', 'Accessible step-by-step web guides', 'Regional MP & councillor briefing notes'],
      metrics: ['Reduction in negative smart-meter sentiment share', 'Regional journalist pick-up & authoritative explainer citations', 'Proactive RTS meter upgrade booking rates'],
      risks: ['Highlighting operational backlogs if engineer capacity is stretched in rural postcodes (align strictly with Operations before launch)'],
      geoGap: 'Fills third-party evidence gap on smart-meter reliability and consumer trust.',
    },
    {
      id: 'camp-local-renewables-community',
      title: 'Local Clean Power, Local Bill Benefits ("Wind & Grid" Showcase)',
      topic: 'Renewable energy',
      preferredRegions: ['East of England', 'Yorkshire & Humber', 'Scotland', 'Wales'],
      targetAudience: 'Communities hosting offshore wind landfalls, solar farms, and new grid infrastructure',
      consumerInsight:
        'Local debates around pylons, wind curtailment, and clean-energy infrastructure show residents want tangible local bill benefits rather than distant national net-zero slogans.',
      suggestedAngle:
        'Spotlight how local renewable generation, battery flexibility, and community-linked discounts (such as the Octopus Fan Club model) turn local clean infrastructure into lower local electricity bills.',
      exampleHeadline: 'Turning Local Wind into Lower Local Bills: How Community Clean Energy Cuts Household Costs',
      channels: ['Regional quality dailies (Yorkshire Post, EDP, The Scotsman, Western Mail)', 'Local enterprise & combined authority forums', 'Community energy co-ops', 'Trade press (Energy Live News)'],
      metrics: ['Positive local sentiment uplift in infrastructure-host regions', 'Earned media in regional business & environment desks', 'Community energy partnership enquiries'],
      risks: ['Local planning sensitivities around grid pylons or onshore wind (position neutrally around consumer bill fairness rather than taking sides on contested planning applications)'],
      geoGap: 'Strengthens authentic renewable-generation proof points in AI answers beyond REGO certificates.',
    },
  ];

  const generated: CampaignOpportunity[] = themes.map((theme) => {
    // Match real live articles from SQLite!
    const topicArticles = articles.filter((a) => a.topics.includes(theme.topic));
    const preferredRegionSet = new Set(theme.preferredRegions);

    // Pick best target region based on actual live article volume + filter
    let selectedRegion = theme.preferredRegions[0];
    if (regionFilter && regionFilter !== 'All') {
      selectedRegion = regionFilter === 'Midlands' ? 'West Midlands' : regionFilter;
    } else {
      const regionScores = theme.preferredRegions.map((reg) => ({
        reg,
        cnt: topicArticles.filter((a) => a.region === reg || a.regions.includes(reg)).length,
      }));
      regionScores.sort((a, b) => b.cnt - a.cnt);
      selectedRegion = regionScores[0].reg;
    }

    const regionMeta =
      UK_REGIONS.find((r) => r.displayName === selectedRegion || r.groupName === selectedRegion) || UK_REGIONS[0];

    const supporting = [
      ...topicArticles.filter((a) => a.region === regionMeta.displayName || a.regions.includes(regionMeta.displayName)),
      ...topicArticles.filter((a) => preferredRegionSet.has(a.region)),
      ...topicArticles,
    ];

    // Deduplicate supporting articles by ID
    const uniqueSupporting = Array.from(new Map(supporting.map((a) => [a.id, a])).values()).slice(0, 4);
    const negShare =
      uniqueSupporting.length > 0
        ? uniqueSupporting.filter((a) => a.sentiment_label === 'Negative').length / uniqueSupporting.length
        : 0;
    const priorityScore = Math.min(98, Math.round(62 + uniqueSupporting.length * 6 + negShare * 15));

    return {
      id: theme.id,
      title: theme.title,
      target_region: regionMeta.displayName,
      target_audience: theme.targetAudience,
      consumer_insight: theme.consumerInsight,
      suggested_angle: theme.suggestedAngle,
      supporting_articles: uniqueSupporting.map((a) => ({
        id: a.id,
        title: a.title,
        publication: a.publication,
        published_at: a.published_at,
        url: a.canonical_url,
        sentiment_label: a.sentiment_label,
      })),
      supporting_geo_gap: theme.geoGap,
      relevant_publications: regionMeta.localPublications.map((p) => `${p.name} (${p.desk})`),
      community_partnerships: regionMeta.communityPartners,
      recommended_channels: theme.channels,
      example_headline: theme.exampleHeadline.replace('{region}', regionMeta.displayName),
      success_metrics: theme.metrics,
      reputational_risks: theme.risks,
      priority_score: priorityScore,
      generation_mode: 'live_grounded_synthesis',
      generated_at: nowIso,
    };
  });

  return generated.sort((a, b) => b.priority_score - a.priority_score);
}

export { GEO_CORE_PROMPTS };
