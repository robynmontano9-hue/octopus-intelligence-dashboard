import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Filter,
  Newspaper,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ArticleRecord, OverviewResponse } from '../types';

interface Props {
  overview: OverviewResponse | null;
  articles: ArticleRecord[];
  loading: boolean;
  error: string | null;
  includeIllustrative: boolean;
  onJumpToGeo: () => void;
  onJumpToRegional: () => void;
}

function sentimentBadgeClass(label: ArticleRecord['sentiment_label']) {
  if (label === 'Positive') return 'bg-octo-turquoise/15 text-octo-turquoise border-octo-turquoise/30';
  if (label === 'Negative') return 'bg-octo-pink/15 text-octo-pink border-octo-pink/35';
  return 'bg-white/10 text-octo-muted border-white/15';
}

function coverageBadge(type: ArticleRecord['coverage_type']) {
  if (type === 'direct_octopus') {
    return {
      text: 'Direct Octopus Energy',
      cls: 'bg-octo-pink/20 text-pink-200 border-octo-pink/40',
    };
  }
  if (type === 'competitor_focus') {
    return {
      text: 'Competitor Coverage',
      cls: 'bg-octo-purple/20 text-purple-200 border-octo-purple/40',
    };
  }
  return {
    text: 'Industry / PR Opportunity',
    cls: 'bg-octo-turquoise/15 text-teal-200 border-octo-turquoise/35',
  };
}

export const OverviewSection: React.FC<Props> = ({
  overview,
  articles,
  loading,
  error,
  includeIllustrative,
  onJumpToGeo,
  onJumpToRegional,
}) => {
  const [coverageFilter, setCoverageFilter] = useState<string>('All');
  const [sentimentFilter, setSentimentFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedArticleId, setExpandedArticleId] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(15);

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      if (coverageFilter !== 'All' && a.coverage_type !== coverageFilter) return false;
      if (sentimentFilter !== 'All' && a.sentiment_label !== sentimentFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${a.title} ${a.publication} ${a.summary} ${a.region} ${a.topics.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [articles, coverageFilter, sentimentFilter, searchQuery]);

  if (loading && !overview) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-octo-panel/80 border border-octo-border/40" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 rounded-2xl bg-octo-panel/80 border border-octo-border/40" />
          <div className="h-80 rounded-2xl bg-octo-panel/80 border border-octo-border/40" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="octo-surface rounded-2xl p-6 border-octo-pink/40 text-pink-200 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-octo-pink" />
        <div>
          <h3 className="font-semibold text-white">Unable to load live overview metrics</h3>
          <p className="text-sm text-octo-muted mt-1">{error}</p>
        </div>
      </div>
    );
  }

  if (!overview) return null;
  const { kpis } = overview;
  const octopusToneLabel =
    kpis.octopusSentiment >= 0.14
      ? 'Positive tone'
      : kpis.octopusSentiment <= -0.14
        ? 'Cautious / negative tone'
        : 'Balanced tone';

  return (
    <div className="space-y-6">
      {/* Executive Plain-English Explainer Banner */}
      <div className="octo-surface rounded-2xl p-5 border-octo-turquoise/30 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-octo-turquoise">
              What This Dashboard Does — Independent Proof of Concept for Octopus Energy UK
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white leading-snug">
              Turn live UK energy press, regional consumer concerns and AI search trends into proactive PR campaigns.
            </h2>
            <p className="text-xs text-octo-muted leading-relaxed">
              This prototype monitors real public UK news and Ofgem/government announcements, maps where energy conversations are happening by region, tests whether AI assistants (like Google Gemini and ChatGPT) recommend Octopus Energy over competitors, and translates those gaps into ready-to-pitch campaign ideas.
            </p>
          </div>
          <span className="text-[11px] font-mono px-3 py-1.5 rounded-xl bg-octo-navy border border-octo-border text-octo-muted shrink-0 self-start">
            Live public UK data · Updated daily
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-octo-navy/85 border border-octo-border/60">
            <div className="font-bold text-white">1. Track UK Energy News</div>
            <p className="text-[11px] text-octo-muted mt-0.5">Separates direct Octopus press from wider industry stories and negative risk alerts.</p>
          </div>
          <button
            onClick={onJumpToRegional}
            className="text-left p-3 rounded-xl bg-octo-navy/85 border border-octo-border/60 hover:border-octo-turquoise/60 transition"
          >
            <div className="font-bold text-octo-turquoise">2. Spot Regional Whitespace →</div>
            <p className="text-[11px] text-octo-muted mt-0.5">Click any of the 12 UK regions to see local bills, heat pump &amp; renewables coverage.</p>
          </button>
          <button
            onClick={onJumpToGeo}
            className="text-left p-3 rounded-xl bg-octo-navy/85 border border-octo-border/60 hover:border-octo-pink/60 transition"
          >
            <div className="font-bold text-pink-300">3. Measure AI Search (GEO) →</div>
            <p className="text-[11px] text-octo-muted mt-0.5">Check if AI engines recommend Octopus Energy and which sources they trust.</p>
          </button>
          <div className="p-3 rounded-xl bg-octo-navy/85 border border-octo-border/60">
            <div className="font-bold text-purple-200">4. Pitch Evidence-Led Campaigns</div>
            <p className="text-[11px] text-octo-muted mt-0.5">Convert live regional &amp; AI visibility gaps into regional press &amp; charity partnerships.</p>
          </div>
        </div>
      </div>

      {/* KPI Row — Executive Friendly Labels */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="octo-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-octo-muted">
            <span>UK Energy News Tracked</span>
            <Newspaper className="w-4 h-4 text-octo-turquoise" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">{kpis.totalArticles}</span>
            <span className="text-xs text-octo-turquoise">unique stories</span>
          </div>
          <p className="text-xs text-octo-muted mt-2 leading-relaxed">
            <strong className="text-pink-300">{kpis.directOctopusCount}</strong> Octopus ·{' '}
            <strong className="text-purple-200">{kpis.competitorFocusCount}</strong> Competitor-only ·{' '}
            <strong className="text-octo-turquoise">{kpis.industryOpportunityCount}</strong> Wider sector
          </p>
        </div>

        <div className="octo-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-octo-muted">
            <span>Octopus Energy Coverage</span>
            <Sparkles className="w-4 h-4 text-octo-pink" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">{kpis.directOctopusCount}</span>
            <span className="text-xs font-medium text-pink-300">
              {octopusToneLabel} ({kpis.octopusSentiment >= 0 ? `+${kpis.octopusSentiment}` : kpis.octopusSentiment})
            </span>
          </div>
          <p className="text-xs text-octo-muted mt-2">
            Direct mentions ({kpis.totalArticles ? Math.round((kpis.directOctopusCount / kpis.totalArticles) * 100) : 0}% of all tracked UK energy news)
          </p>
        </div>

        <div className="octo-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-octo-muted">
            <span>Proactive PR Opportunities</span>
            <TrendingUp className="w-4 h-4 text-octo-turquoise" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">{kpis.industryOpportunityCount}</span>
            <span className="text-xs text-octo-muted">wider sector stories</span>
          </div>
          <button
            onClick={onJumpToRegional}
            className="text-xs text-octo-turquoise hover:underline mt-2 inline-flex items-center gap-1"
          >
            Stories not naming a supplier yet <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="octo-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-octo-muted">
            <span>Reputational Risk Watch</span>
            <AlertTriangle className="w-4 h-4 text-octo-pink" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">{kpis.negativeRiskCount}</span>
            <span className="text-xs text-pink-300">
              of {kpis.totalArticles} ({kpis.totalArticles ? Math.round((kpis.negativeRiskCount / kpis.totalArticles) * 100) : 0}%)
            </span>
          </div>
          <p className="text-xs text-octo-muted mt-2">
            Negative-tone subset across all {kpis.totalArticles} stories (bills, faults, probes)
          </p>
        </div>

        <div className="octo-surface rounded-2xl p-5 sm:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-octo-muted">
            <span>AI Search Visibility (GEO)</span>
            <CheckCircle2 className="w-4 h-4 text-octo-purple" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">
              {kpis.geoMentionRate !== null ? `${kpis.geoMentionRate}%` : '—'}
            </span>
            <span className="text-xs text-octo-muted">
              {kpis.liveGeoRunsCount > 0
                ? `across ${kpis.liveGeoRunsCount} live AI test${kpis.liveGeoRunsCount > 1 ? 's' : ''}`
                : includeIllustrative
                  ? 'Illustrative demo'
                  : 'Connect AI key'}
            </span>
          </div>
          <button
            onClick={onJumpToGeo}
            className="text-xs text-octo-violet hover:underline mt-2 inline-flex items-center gap-1"
          >
            Open AI Visibility &amp; Citation Audit <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 octo-surface rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Live UK Coverage Velocity (Direct vs. Competitor vs. Sector)</h2>
              <p className="text-xs text-octo-muted">
                Deduplicated daily volume across Ofgem, DESNZ, Guardian, BBC Business, Energy Live News &amp; UK regional press
              </p>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-octo-turquoise/10 text-octo-turquoise border border-octo-turquoise/25">
              LIVE PUBLIC MEDIA DATA
            </span>
          </div>
          <div className="h-64 w-full">
            {overview.timeline.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overview.timeline} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradOcto" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF2A85" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#FF2A85" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gradInd" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00E5C3" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#00E5C3" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gradComp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(183,148,246,0.12)" />
                  <XAxis dataKey="date" tick={{ fill: '#B4A9D6', fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                  <YAxis tick={{ fill: '#B4A9D6', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#140536',
                      border: '1px solid rgba(183,148,246,0.28)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F7F5FF',
                    }}
                  />
                  <Area type="monotone" dataKey="industry" name="Industry / Policy" stackId="1" stroke="#00E5C3" fill="url(#gradInd)" strokeWidth={2} />
                  <Area type="monotone" dataKey="competitors" name="Competitors" stackId="1" stroke="#8B5CF6" fill="url(#gradComp)" strokeWidth={2} />
                  <Area type="monotone" dataKey="octopus" name="Direct Octopus" stackId="1" stroke="#FF2A85" fill="url(#gradOcto)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-octo-muted">
                No articles match the current filter window.
              </div>
            )}
          </div>
        </div>

        <div className="octo-surface rounded-2xl p-5">
          <h2 className="text-base font-bold text-white">Monitored Energy Topics</h2>
          <p className="text-xs text-octo-muted mb-4">Total live coverage vs. negative-sentiment risk stories</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={overview.topicCounts.slice(0, 7)}
                layout="vertical"
                margin={{ top: 0, right: 12, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(183,148,246,0.1)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#B4A9D6', fontSize: 11 }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="topic"
                  width={132}
                  tick={{ fill: '#E5DEFF', fontSize: 11 }}
                  tickFormatter={(v: string) => (v.length > 20 ? `${v.slice(0, 19)}…` : v)}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#140536',
                    border: '1px solid rgba(183,148,246,0.28)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F7F5FF',
                  }}
                />
                <Bar dataKey="total" name="Total Stories" fill="#8B5CF6" radius={[0, 5, 5, 0]} />
                <Bar dataKey="negative" name="Negative Risk" fill="#FF2A85" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Media Intelligence Feed */}
      <div className="octo-surface rounded-2xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-octo-border/60">
          <div>
            <h2 className="text-lg font-bold text-white">Live Media &amp; Regulatory Intelligence Feed</h2>
            <p className="text-xs text-octo-muted mt-0.5">
              Deduplicated real-time stories from Ofgem, DESNZ, national dailies, regional publications &amp; energy trade press
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-octo-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search headlines, publications..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-octo-navy border border-octo-border text-white placeholder:text-octo-muted focus:outline-none focus:border-octo-turquoise w-56"
              />
            </div>

            <div className="inline-flex items-center gap-1 bg-octo-navy p-1 rounded-lg border border-octo-border">
              {[
                { key: 'All', label: 'All' },
                { key: 'direct_octopus', label: 'Direct Octopus' },
                { key: 'competitor_focus', label: 'Competitors' },
                { key: 'industry_opportunity', label: 'Industry Opps' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setCoverageFilter(tab.key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                    coverageFilter === tab.key
                      ? 'bg-octo-pink text-white'
                      : 'text-octo-muted hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs">
              <Filter className="w-3.5 h-3.5 text-octo-muted" />
              <select
                value={sentimentFilter}
                onChange={(e) => setSentimentFilter(e.target.value)}
                className="bg-octo-navy border border-octo-border rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-octo-turquoise"
              >
                <option value="All">All Sentiment</option>
                <option value="Positive">Positive</option>
                <option value="Neutral">Neutral</option>
                <option value="Negative">Negative (Risks)</option>
              </select>
            </div>
          </div>
        </div>

        {filteredArticles.length === 0 ? (
          <div className="py-12 text-center text-sm text-octo-muted">
            No live articles match the active search or filter combination. Try widening the date range or resetting filters.
          </div>
        ) : (
          <div className="divide-y divide-octo-border/40">
            {filteredArticles.slice(0, visibleCount).map((art) => {
              const expanded = expandedArticleId === art.id;
              const cov = coverageBadge(art.coverage_type);
              return (
                <div key={art.id} className="py-4 hover:bg-white/[0.02] px-2 rounded-xl transition">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className={`px-2 py-0.5 rounded-full border font-medium ${cov.cls}`}>
                          {cov.text}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full border font-medium ${sentimentBadgeClass(art.sentiment_label)}`}>
                          {art.sentiment_label} ({art.sentiment_score >= 0 ? `+${art.sentiment_score}` : art.sentiment_score})
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white/5 text-octo-muted border border-white/10">
                          {art.region}
                        </span>
                        {art.duplicate_count > 1 && (
                          <span className="px-2 py-0.5 rounded-full bg-octo-purple/20 text-purple-200 border border-octo-purple/30 inline-flex items-center gap-1">
                            <Copy className="w-3 h-3" /> {art.duplicate_count} clustered sources
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-white leading-snug">
                        <a
                          href={art.canonical_url}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-octo-turquoise transition inline-flex items-center gap-1.5"
                        >
                          {art.title}
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        </a>
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-octo-muted">
                        <span className="font-medium text-purple-200">{art.publication}</span>
                        <span>•</span>
                        <span className="font-mono">{new Date(art.published_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                        <span>•</span>
                        <span>{art.topics.slice(0, 3).join(', ')}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => setExpandedArticleId(expanded ? null : art.id)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-octo-navy border border-octo-border text-octo-muted hover:text-white hover:border-octo-turquoise/50 transition inline-flex items-center gap-1 self-start shrink-0"
                    >
                      {expanded ? 'Hide Summary' : 'AI Summary'}
                      {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {expanded && (
                    <div className="mt-3 p-3.5 rounded-xl bg-octo-navy/90 border border-octo-border/80 text-xs space-y-2">
                      <p className="text-octo-text leading-relaxed">{art.summary}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-octo-border/40 text-[11px] text-octo-muted">
                        <span>
                          Summary provenance:{' '}
                          <strong className="text-octo-turquoise">
                            {art.summary_source === 'llm_api' ? 'Configured LLM API' : 'Extractive NLP (Live RSS Snippet)'}
                          </strong>{' '}
                          · Source feed: {art.source_feed}
                        </span>
                        {art.competitors.length > 0 && (
                          <span>Competitors tagged: {art.competitors.join(', ')}</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredArticles.length > visibleCount && (
              <div className="pt-4 text-center">
                <button
                  onClick={() => setVisibleCount((c) => c + 20)}
                  className="px-4 py-2 rounded-xl bg-octo-card border border-octo-border text-xs font-semibold text-white hover:border-octo-turquoise transition"
                >
                  Load more live articles ({filteredArticles.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
