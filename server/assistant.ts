import { listGeoRuns, listPublicCitationAudits, queryArticles } from './db.js';
import { buildContentGapAnalysis, generateCampaignOpportunities, getApiKey, getIntegrationsStatus } from './geoEngine.js';
import type { ArticleRecord } from './types.js';
import { UK_REGIONS } from './ukRegionsData.js';

export interface AssistantResponse {
  answer: string;
  mode: 'live_llm' | 'grounded_retrieval_engine';
  modelUsed: string;
  sources: Array<{
    title: string;
    publication: string;
    published_at: string;
    url: string;
    type: 'live_article' | 'public_audit' | 'geo_run';
  }>;
  uncertaintyNote: string;
  generatedAt: string;
}

function findRelevantArticles(question: string, allArticles: ArticleRecord[]): ArticleRecord[] {
  const q = question.toLowerCase();
  const matchedRegions = UK_REGIONS.filter(
    (r) =>
      q.includes(r.displayName.toLowerCase()) ||
      q.includes(r.groupName.toLowerCase()) ||
      r.keywords.some((kw) => kw.length > 4 && q.includes(kw)),
  ).map((r) => r.displayName);

  const tokens = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !['what', 'which', 'should', 'octopus', 'energy', 'this', 'week', 'that', 'with', 'from', 'about', 'more', 'could', 'would'].includes(w));

  const scored = allArticles.map((art) => {
    let score = 0;
    const hay = `${art.title} ${art.summary} ${art.topics.join(' ')} ${art.competitors.join(' ')} ${art.region}`.toLowerCase();
    for (const reg of matchedRegions) {
      if (art.region === reg || art.regions.includes(reg)) score += 6;
    }
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 2;
    }
    if (q.includes('british gas') && art.competitors.includes('British Gas')) score += 5;
    if (q.includes('ovo') && art.competitors.includes('OVO Energy')) score += 5;
    if (q.includes('edf') && art.competitors.includes('EDF')) score += 5;
    if (q.includes('scottishpower') && art.competitors.includes('ScottishPower')) score += 5;
    if (q.includes('e.on') && art.competitors.includes('E.ON Next')) score += 5;
    if (q.includes('risk') && art.sentiment_label === 'Negative') score += 4;
    if (q.includes('smart tariff') && (art.topics.includes('Energy tariffs') || art.topics.includes('Electric vehicle charging'))) score += 4;
    if (q.includes('heat pump') && art.topics.includes('Heat pumps')) score += 5;
    return { art, score };
  });

  scored.sort((a, b) => b.score - a.score || new Date(b.art.published_at).getTime() - new Date(a.art.published_at).getTime());
  const top = scored.filter((s) => s.score > 0).slice(0, 6).map((s) => s.art);
  return top.length >= 3 ? top : allArticles.slice(0, 5);
}

async function tryLiveLlmSynthesis(question: string, contextBlock: string): Promise<{ text: string; model: string } | null> {
  const gemini = getApiKey('gemini');
  if (gemini.key) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(gemini.key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `You are the Octopus Intelligence AI Communications Strategy Assistant (an independent, external prototype for Octopus Energy UK PR & communications teams). Answer the user's question strictly using the retrieved database evidence below. Cite specific article headlines and publications from the context, separate verified live facts from strategic recommendations, never fabricate statistics, and explicitly state any data limitations or uncertainty.\n\nRETRIEVED DASHBOARD EVIDENCE:\n${contextBlock}\n\nUSER QUESTION:\n${question}`,
                  },
                ],
              },
            ],
          }),
        },
      );
      if (res.ok) {
        const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
        const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n').trim();
        if (text) return { text, model: 'gemini-3.8-flash' };
      }
    } catch {
      // fall through to grounded retrieval engine
    }
  }

  const openai = getApiKey('openai');
  if (openai.key) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openai.key}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content:
                'You are the Octopus Intelligence AI Communications Strategy Assistant. Answer strictly from the provided retrieved evidence, citing publication names and headlines, separating verified live facts from recommendations, and explicitly noting any uncertainty or unconnected AI APIs.',
            },
            { role: 'user', content: `EVIDENCE:\n${contextBlock}\n\nQUESTION: ${question}` },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { text, model: 'gpt-4o-mini' };
      }
    } catch {
      // fall through
    }
  }

  return null;
}

export async function answerStrategyQuestion(question: string, includeIllustrativeGeo: boolean): Promise<AssistantResponse> {
  const allArticles = queryArticles({ limit: 400 });
  const relevant = findRelevantArticles(question, allArticles);
  const integrations = getIntegrationsStatus();
  const configuredCount = integrations.filter((i) => i.configured).length;
  const liveGeoRuns = listGeoRuns(false);
  const allGeoRuns = listGeoRuns(includeIllustrativeGeo);
  const audits = listPublicCitationAudits();
  const gaps = buildContentGapAnalysis(includeIllustrativeGeo);
  const campaigns = generateCampaignOpportunities();

  const octopusArticles = allArticles.filter((a) => a.mentions_octopus);
  const negativeArticles = allArticles.filter((a) => a.sentiment_label === 'Negative');
  const britishGasArticles = allArticles.filter((a) => a.competitors.includes('British Gas'));
  const octopusAudit = audits.find((a) => a.entity_name === 'Octopus Energy');
  const bgAudit = audits.find((a) => a.entity_name === 'British Gas');

  const contextLines = [
    `Live SQLite database totals: ${allArticles.length} deduplicated UK energy articles (${octopusArticles.length} direct Octopus Energy mentions, ${britishGasArticles.length} British Gas mentions, ${negativeArticles.length} negative-sentiment stories).`,
    `Live AI platform API keys configured: ${configuredCount}/4. Verified live GEO API runs stored: ${liveGeoRuns.length}.`,
    octopusAudit
      ? `Live Public Citation Audit — Octopus Energy: Wikipedia ${octopusAudit.wikipedia_bytes} bytes (${octopusAudit.wikipedia_sections_count} sections), GOV.UK mentions: ${octopusAudit.govuk_results_count}.`
      : '',
    bgAudit
      ? `Live Public Citation Audit — British Gas: Wikipedia ${bgAudit.wikipedia_bytes} bytes (${bgAudit.wikipedia_sections_count} sections), GOV.UK mentions: ${bgAudit.govuk_results_count}.`
      : '',
    `Top retrieved live articles:`,
    ...relevant.map(
      (a, idx) =>
        `[${idx + 1}] "${a.title}" — ${a.publication} (${a.published_at.slice(0, 10)}, Region: ${a.region}, Sentiment: ${a.sentiment_label}, Topics: ${a.topics.join(', ')})`,
    ),
    `Identified GEO Content Gaps: ${gaps.gaps.map((g) => `${g.question} [${g.octopusVisibilityStatus}; leaders: ${g.leadingCompetitors.join(', ')}]`).join('; ')}.`,
  ]
    .filter(Boolean)
    .join('\n');

  const sources: AssistantResponse['sources'] = relevant.slice(0, 5).map((a) => ({
    title: a.title,
    publication: a.publication,
    published_at: a.published_at,
    url: a.canonical_url,
    type: 'live_article',
  }));

  if (octopusAudit) {
    sources.push({
      title: `Live Wikipedia & GOV.UK Authority Audit (${octopusAudit.wikipedia_title})`,
      publication: 'Wikipedia API + GOV.UK Search API',
      published_at: octopusAudit.audited_at,
      url: octopusAudit.wikipedia_url,
      type: 'public_audit',
    });
  }

  const uncertaintyNote =
    configuredCount === 0
      ? 'Uncertainty & Data Scope: Media counts, sentiment, regional coverage, and Wikipedia/GOV.UK citation audits are 100% live public data from SQLite. Live third-party AI model testing (ChatGPT, Claude, Gemini, Perplexity) is not yet connected because no API keys are configured in Integrations & API Settings; any GEO benchmark references are explicitly marked illustrative until keys are added.'
      : `Uncertainty & Data Scope: Grounded in ${allArticles.length} live retrieved UK articles, live Wikipedia/GOV.UK audits, and ${liveGeoRuns.length} verified live AI API run(s). Media sentiment uses transparent lexicon scoring and should be validated by a human communications lead before external comment.`;

  // Try real LLM first if user configured a key
  const llmRes = await tryLiveLlmSynthesis(question, contextLines);
  if (llmRes) {
    return {
      answer: llmRes.text,
      mode: 'live_llm',
      modelUsed: llmRes.model,
      sources,
      uncertaintyNote,
      generatedAt: new Date().toISOString(),
    };
  }

  // Otherwise run our intelligent, deeply grounded deterministic strategy synthesis engine
  const q = question.toLowerCase();
  const matchedRegion = UK_REGIONS.find(
    (r) =>
      q.includes(r.displayName.toLowerCase()) ||
      q.includes(r.groupName.toLowerCase()) ||
      r.keywords.some((kw) => kw.length > 4 && q.includes(kw)),
  );

  let answer = '';

  if (matchedRegion) {
    const regArticles = allArticles.filter(
      (a) => a.region === matchedRegion.displayName || a.regions.includes(matchedRegion.displayName),
    );
    const regOctopus = regArticles.filter((a) => a.mentions_octopus).length;
    const regNeg = regArticles.filter((a) => a.sentiment_label === 'Negative').length;
    const topTopics = countTop(regArticles.flatMap((a) => a.topics)).slice(0, 3);
    const regPubs = matchedRegion.localPublications.map((p) => `${p.name} (${p.desk})`).join(', ');

    answer = [
      `**Regional Communications Brief: ${matchedRegion.displayName}**`,
      ``,
      `**1. Verified Live Signal (${regArticles.length} matched articles in database):**`,
      `- Direct Octopus Energy mentions in ${matchedRegion.displayName}: **${regOctopus}** | Negative-sentiment regional stories: **${regNeg}**.`,
      `- Dominant regional themes detected: ${topTopics.length > 0 ? topTopics.map(([t, c]) => `${t} (${c})`).join(', ') : 'Broad national UK energy bill & policy spillover (underserved local coverage opportunity)'}.`,
      regArticles.length > 0
        ? `- Key live headline: *"${regArticles[0].title}"* (${regArticles[0].publication}, ${regArticles[0].published_at.slice(0, 10)}).`
        : `- No high-volume local spike yet in the current RSS window, meaning ${matchedRegion.displayName} is an **open whitespace opportunity** for proactive regional pitching.`,
      ``,
      `**2. Policy & Consumer Context (${matchedRegion.displayName}):**`,
      ...matchedRegion.publicPolicies.map((p) => `- ${p}`),
      ``,
      `**3. Recommended Regional PR Action (AI Strategy Recommendation):**`,
      `- Pitch an evidence-led local consumer angle focusing on **${matchedRegion.renewableFocus[0]}** to **${regPubs}**.`,
      `- Co-deliver transparent consumer advice with **${matchedRegion.communityPartners.slice(0, 2).join(' and ')}** to earn high-authority third-party regional citations.`,
    ].join('\n');
  } else if (q.includes('british gas') || q.includes('competitor') || q.includes('ai-generated recommendation')) {
    answer = [
      `**Why British Gas Appears Frequently in AI Recommendations & Public Citation Sources**`,
      ``,
      `**1. Verified Live Public Authority Footprint:**`,
      `- **GOV.UK / Regulatory index:** British Gas appears in **${bgAudit?.govuk_results_count ?? 'N/A'}** GOV.UK records vs. **${octopusAudit?.govuk_results_count ?? 'N/A'}** for Octopus Energy.`,
      `- **Wikipedia entity depth:** British Gas's article is **${bgAudit ? `${Math.round(bgAudit.wikipedia_bytes / 1024)} KB` : 'N/A'}** (${bgAudit?.wikipedia_sections_count ?? 0} sections) vs. **${octopusAudit ? `${Math.round(octopusAudit.wikipedia_bytes / 1024)} KB` : 'N/A'}** (${octopusAudit?.wikipedia_sections_count ?? 0} sections) for Octopus Energy.`,
      `- **Live media monitoring:** British Gas appears in **${britishGasArticles.length}** live retrieved articles vs. **${octopusArticles.length}** for Octopus Energy.`,
      ``,
      `**2. Structural Reasons Behind AI Visibility Gaps:**`,
      `- **Legacy charity & hardship co-citations:** The British Gas Energy Trust (open to non-customers) is widely linked by Citizens Advice, local councils, and debt charities, giving British Gas strong authority on *"help vulnerable customers"* queries.`,
      `- **Simple flat-tariff & price-match headlines:** Incumbents benefit from straightforward headline comparisons on heat pump price-match promises and standard variable tariffs.`,
      ``,
      `**3. Recommended Ethical GEO Response (AI Strategy Recommendation):**`,
      `- Strengthen third-party earned media around **Octopus Assist** regional outcomes and **itemised local heat pump costs** across regional dailies and independent personal-finance guides.`,
      `- Publish clean, clearly dated, structured consumer explainer pages on \`octopus.energy\` answering exact comparison and eligibility questions.`,
    ].join('\n');
  } else if (q.includes('failing to address') || q.includes('gap') || q.includes('earned media') || q.includes('geo')) {
    answer = [
      `**Priority GEO Content Gaps & Ethical Earned Media Opportunities**`,
      ``,
      `**1. Highest-Priority Consumer Question Gaps:**`,
      ...gaps.gaps.map(
        (g) =>
          `- **${g.question}** (*Status: ${g.octopusVisibilityStatus}* — competitors strongly associated: ${g.leadingCompetitors.join(', ')}). ${g.evidenceSource}`,
      ),
      ``,
      `**2. High-Authority Earned Media Actions to Strengthen GEO (Strictly Ethical):**`,
      `- **Consumer & Charity Co-Citations:** Co-publish transparent regional winter-support guides with Citizens Advice and National Energy Action citing verified Octopus Assist numbers.`,
      `- **Regional Press Case Studies:** Place real, metered local heat pump and smart-tariff household stories in regional quality dailies (*The Yorkshire Post*, *Manchester Evening News*, *The Scotsman*, *WalesOnline*) — regional news domains are consistently trusted by AI search retrievers.`,
      `- **Structured First-Party Explainers:** Keep regional standing-charge, RTS meter switch-off, and EV tariff comparison pages cleanly dated and aligned with Ofgem TDCV benchmarks.`,
    ].join('\n');
  } else if (q.includes('smart tariff') || q.includes('campaign')) {
    const evCamp = campaigns.find((c) => c.id === 'camp-ev-smart-tariff-playbook') || campaigns[0];
    answer = [
      `**Recommended Regional Campaign: ${evCamp.title}**`,
      ``,
      `- **Target Region:** ${evCamp.target_region} (expandable to commuter-heavy corridors in South East, West Midlands, and North West).`,
      `- **Target Audience:** ${evCamp.target_audience}.`,
      `- **Consumer Insight:** ${evCamp.consumer_insight}`,
      `- **Suggested PR Angle:** ${evCamp.suggested_angle}`,
      `- **Example Press Release Headline:** *"${evCamp.example_headline}"*`,
      `- **Target Publications:** ${evCamp.relevant_publications.join('; ')}.`,
      `- **Community Partners:** ${evCamp.community_partnerships.join(', ')}.`,
      `- **Watch-out / Reputational Risk:** ${evCamp.reputational_risks.join(' ')}`,
    ].join('\n');
  } else {
    // Default: "What should Octopus Energy's PR team prioritise this week?"
    const topTopics = countTop(allArticles.flatMap((a) => a.topics)).slice(0, 4);
    const urgentNegative = negativeArticles.slice(0, 3);
    const topCamp = campaigns[0];

    answer = [
      `**Weekly PR & Communications Priority Briefing (Grounded in ${allArticles.length} Live UK Articles)**`,
      ``,
      `**1. Emerging Reputational & Industry Risk Watch (${negativeArticles.length} negative-sentiment stories tracked):**`,
      ...urgentNegative.map(
        (a) => `- **${a.publication}** (${a.region}): *"${a.title}"* — topics: ${a.topics.slice(0, 2).join(', ')}.`,
      ),
      ``,
      `**2. Dominant UK Energy Conversation This Week:**`,
      `- Top active topics: ${topTopics.map(([t, c]) => `**${t}** (${c} articles)`).join(' · ')}.`,
      `- Direct Octopus Energy coverage: **${octopusArticles.length}** articles vs. **${allArticles.filter((a) => a.coverage_type === 'industry_opportunity').length}** wider industry/policy stories open for proactive expert commentary.`,
      ``,
      `**3. Top Recommended Proactive Action (AI Strategy Recommendation):**`,
      `- **Launch:** *${topCamp.title}* in **${topCamp.target_region}** (*"${topCamp.example_headline}"*).`,
      `- **Close Top GEO Gap:** Prioritise earned media & charity co-citations on **vulnerable-customer support (Octopus Assist)** and **real local heat pump costs** (${allGeoRuns.length} GEO records tracked; connect live AI API keys to run real-time model verification).`,
    ].join('\n');
  }

  return {
    answer,
    mode: 'grounded_retrieval_engine',
    modelUsed: 'SQLite Grounded Retrieval & Strategy Synthesiser (Zero-Key Live Mode)',
    sources,
    uncertaintyNote,
    generatedAt: new Date().toISOString(),
  };
}

function countTop(items: string[]): Array<[string, number]> {
  const map = new Map<string, number>();
  for (const item of items) {
    map.set(item, (map.get(item) || 0) + 1);
  }
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
}
