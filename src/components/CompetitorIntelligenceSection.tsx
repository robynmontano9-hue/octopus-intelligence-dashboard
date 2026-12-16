import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Scale,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CompetitorsResponse } from '../types';

interface Props {
  data: CompetitorsResponse | null;
  loading: boolean;
  error: string | null;
}

export const CompetitorIntelligenceSection: React.FC<Props> = ({ data, loading, error }) => {
  const [showMethodology, setShowMethodology] = useState<boolean>(false);
  const [expandedSupplier, setExpandedSupplier] = useState<string | null>('British Gas');

  if (loading && !data) {
    return <div className="octo-surface rounded-2xl p-8 animate-pulse h-96" />;
  }
  if (error || !data) {
    return (
      <div className="octo-surface rounded-2xl p-6 text-pink-200 text-sm">
        Failed to load competitor intelligence: {error}
      </div>
    );
  }

  const chartData = data.comparison.map((c) => ({
    supplier: c.supplier.replace('Other UK Suppliers', 'Other UK'),
    shareOfVoice: c.shareOfVoice,
    aiVisibility: c.aiVisibilityPct ?? 0,
    mediaMentions: c.mediaMentions,
  }));

  return (
    <div className="space-y-6">
      <div className="octo-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Scale className="w-5 h-5 text-octo-pink" />
            UK Energy Supplier Competitor Intelligence
          </h2>
          <p className="text-xs text-octo-muted mt-0.5">
            Live comparative share of voice, lexicon sentiment, public authority footprint, and AI visibility across UK energy suppliers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-octo-navy border border-octo-border text-octo-muted">
            GEO Basis: <strong className="text-white">{data.geoModeLabel}</strong>
          </span>
          <button
            onClick={() => setShowMethodology((v) => !v)}
            className="px-3 py-1.5 rounded-xl bg-octo-card border border-octo-border hover:border-octo-turquoise text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
          >
            <BookOpen className="w-3.5 h-3.5 text-octo-turquoise" />
            {showMethodology ? 'Hide Methodology' : 'Scoring Methodology'}
          </button>
        </div>
      </div>

      {showMethodology && (
        <div className="octo-surface rounded-2xl p-5 border-octo-turquoise/40 space-y-2.5 text-xs">
          <h3 className="text-sm font-bold text-octo-turquoise flex items-center gap-1.5">
            <Info className="w-4 h-4" /> Transparent, Documented Scoring Methodology
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-octo-muted">
            {Object.entries(data.methodology).map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl bg-octo-navy/80 border border-octo-border/60">
                <div className="font-semibold text-white capitalize mb-1">{k.replace(/([A-Z])/g, ' $1')}</div>
                <p className="leading-relaxed">{v}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Comparative Chart */}
      <div className="octo-surface rounded-2xl p-5">
        <div className="mb-4">
          <h3 className="text-base font-bold text-white">Live Media Share of Voice (%) vs. AI Visibility (%)</h3>
          <p className="text-xs text-octo-muted">
            Side-by-side comparison of earned media share (verified SQLite RSS) and GEO prompt visibility
          </p>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(183,148,246,0.12)" />
              <XAxis dataKey="supplier" tick={{ fill: '#E5DEFF', fontSize: 11 }} />
              <YAxis tick={{ fill: '#B4A9D6', fontSize: 11 }} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#140536',
                  border: '1px solid rgba(183,148,246,0.3)',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="shareOfVoice" name="Live Media Share of Voice %" fill="#FF2A85" radius={[6, 6, 0, 0]} />
              <Bar dataKey="aiVisibility" name="AI Visibility %" fill="#00E5C3" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Competitor Matrix Table + Expandable Narratives */}
      <div className="octo-surface rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-octo-turquoise" />
          Supplier Narrative &amp; Authority Breakdown
        </h3>

        <div className="space-y-2.5">
          {data.comparison.map((row) => {
            const expanded = expandedSupplier === row.supplier;
            return (
              <div
                key={row.supplier}
                className={`rounded-xl border p-4 transition ${
                  row.isOctopus
                    ? 'bg-gradient-to-r from-octo-pink/15 via-octo-navy to-octo-navy border-octo-pink/45'
                    : 'bg-octo-navy/80 border-octo-border/70'
                }`}
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  <div className="md:col-span-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{row.supplier}</span>
                      {row.isOctopus && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-octo-pink text-white">
                          TARGET BRAND
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-octo-muted mt-0.5">
                      {row.dominantTopics.length > 0 ? row.dominantTopics.join(' · ') : 'Low current feed volume'}
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <div className="text-[10px] uppercase text-octo-muted">Media Mentions</div>
                    <div className="text-sm font-mono font-bold text-white">
                      {row.mediaMentions} <span className="text-xs text-octo-pink">({row.shareOfVoice}%)</span>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <div className="text-[10px] uppercase text-octo-muted">Sentiment</div>
                    <div
                      className={`text-sm font-mono font-bold ${
                        row.sentimentLabel === 'Positive'
                          ? 'text-octo-turquoise'
                          : row.sentimentLabel === 'Negative'
                            ? 'text-octo-pink'
                            : 'text-purple-200'
                      }`}
                    >
                      {row.sentimentLabel} ({row.avgSentiment >= 0 ? `+${row.avgSentiment}` : row.avgSentiment})
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <div className="text-[10px] uppercase text-octo-muted">AI Visibility</div>
                    <div className="text-sm font-mono font-bold text-octo-turquoise">
                      {row.aiVisibilityPct !== null ? `${row.aiVisibilityPct}%` : 'No API runs'}
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <div className="text-[10px] uppercase text-octo-muted">GOV.UK / Wiki</div>
                    <div className="text-xs font-mono text-purple-200">
                      {row.govukResultsCount !== null ? `${row.govukResultsCount} gov` : '—'} ·{' '}
                      {row.wikipediaBytes !== null ? `${(row.wikipediaBytes / 1024).toFixed(0)} KB` : '—'}
                    </div>
                  </div>

                  <div className="md:col-span-1 flex md:justify-end">
                    <button
                      onClick={() => setExpandedSupplier(expanded ? null : row.supplier)}
                      className="px-2.5 py-1.5 rounded-lg bg-octo-card border border-octo-border text-xs text-octo-muted hover:text-white inline-flex items-center gap-1"
                    >
                      {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-3 pt-3 border-t border-octo-border/50 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-octo-muted">
                      Recent Verified Headlines Mentioning {row.supplier}
                    </div>
                    {row.recentHeadlines.length === 0 ? (
                      <p className="text-xs text-octo-muted">No direct headlines captured in the active filter window.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        {row.recentHeadlines.map((h, i) => (
                          <a
                            key={i}
                            href={h.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2.5 rounded-lg bg-octo-bg/70 border border-octo-border/60 hover:border-octo-turquoise/50 transition text-xs space-y-1"
                          >
                            <div className="font-medium text-white line-clamp-2">{h.title}</div>
                            <div className="text-[10px] text-octo-muted flex items-center justify-between">
                              <span>{h.publication}</span>
                              <ExternalLink className="w-3 h-3" />
                            </div>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
