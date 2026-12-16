import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Megaphone,
  Newspaper,
  Radio,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import type { CampaignOpportunity } from '../types';

interface Props {
  campaigns: CampaignOpportunity[];
  provenanceNote: string;
  loading: boolean;
  error: string | null;
}

export const CampaignOpportunitiesSection: React.FC<Props> = ({
  campaigns,
  provenanceNote,
  loading,
  error,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(campaigns[0]?.id || 'camp-heat-pump-clarity');

  if (loading && campaigns.length === 0) {
    return <div className="octo-surface rounded-2xl p-8 animate-pulse h-96" />;
  }
  if (error) {
    return (
      <div className="octo-surface rounded-2xl p-6 text-pink-200 text-sm">
        Failed to generate campaign opportunities: {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Provenance Distinction Banner */}
      <div className="octo-surface rounded-2xl p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-octo-turquoise" />
            AI-Powered Campaign Opportunity Engine
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="px-2.5 py-0.5 rounded-full bg-octo-turquoise/15 text-octo-turquoise border border-octo-turquoise/30">
              VERIFIED LIVE SOURCE NEWS
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-octo-pink/15 text-pink-200 border border-octo-pink/35">
              AI-GENERATED PR RECOMMENDATIONS
            </span>
          </div>
        </div>
        <p className="text-xs text-octo-muted">{provenanceNote}</p>
      </div>

      {/* Campaign Cards */}
      <div className="space-y-4">
        {campaigns.map((camp) => {
          const open = expandedId === camp.id;
          return (
            <div key={camp.id} className="octo-surface rounded-2xl p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-mono px-2.5 py-0.5 rounded-full bg-octo-pink/20 text-pink-200 border border-octo-pink/40">
                      Priority {camp.priority_score}/100
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-octo-turquoise/15 text-octo-turquoise border border-octo-turquoise/35">
                      Target Region: {camp.target_region}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/5 text-octo-muted border border-white/10">
                      {camp.supporting_articles.length} verified live supporting articles
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white">{camp.title}</h3>
                  <p className="text-xs text-octo-muted italic">
                    Example Press Release Headline: <strong className="text-purple-100 not-italic">“{camp.example_headline}”</strong>
                  </p>
                </div>

                <button
                  onClick={() => setExpandedId(open ? null : camp.id)}
                  className="px-3.5 py-2 rounded-xl bg-octo-navy border border-octo-border hover:border-octo-turquoise text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 self-start"
                >
                  {open ? 'Collapse Brief' : 'Open Full Campaign Brief'}
                  {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {open && (
                <div className="pt-4 border-t border-octo-border/60 space-y-5">
                  {/* Clearly Segregated Verified Live Source Findings */}
                  <div className="rounded-xl bg-octo-turquoise/10 border border-octo-turquoise/30 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-octo-turquoise flex items-center gap-1.5">
                        <Newspaper className="w-4 h-4" /> Verified Live Supporting News &amp; Research
                      </h4>
                      {camp.supporting_geo_gap && (
                        <span className="text-[11px] text-teal-100 font-medium">{camp.supporting_geo_gap}</span>
                      )}
                    </div>
                    {camp.supporting_articles.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {camp.supporting_articles.map((art) => (
                          <a
                            key={art.id}
                            href={art.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-3 rounded-lg bg-octo-bg/75 border border-octo-border/60 hover:border-octo-turquoise transition flex items-start justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-semibold text-white leading-snug">{art.title}</div>
                              <div className="text-[11px] text-octo-muted mt-1">
                                {art.publication} · {art.published_at.slice(0, 10)} · {art.sentiment_label}
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-octo-turquoise shrink-0 mt-0.5" />
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-octo-muted">Grounded in national UK policy &amp; GEO gap signals; refresh feeds for newer topic spikes.</p>
                    )}
                  </div>

                  {/* AI-Generated Strategic Recommendation Grid */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-octo-pink flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> AI-Generated Campaign Recommendation (Editorial Proposal)
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="p-3.5 rounded-xl bg-octo-navy/80 border border-octo-border/60 space-y-1.5">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-octo-pink" /> Target Audience &amp; Consumer Insight
                        </div>
                        <p className="text-purple-200 font-medium">{camp.target_audience}</p>
                        <p className="text-octo-muted leading-relaxed">{camp.consumer_insight}</p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-octo-navy/80 border border-octo-border/60 space-y-1.5">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-octo-turquoise" /> Suggested Communications Angle
                        </div>
                        <p className="text-octo-text leading-relaxed">{camp.suggested_angle}</p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-octo-navy/80 border border-octo-border/60 space-y-1.5">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Newspaper className="w-3.5 h-3.5 text-octo-turquoise" /> Relevant Publications &amp; Partnerships
                        </div>
                        <div className="text-octo-muted">
                          <strong className="text-purple-200">Media Desks:</strong> {camp.relevant_publications.join(' · ')}
                        </div>
                        <div className="text-octo-muted pt-1 flex items-start gap-1.5">
                          <Users className="w-3.5 h-3.5 text-octo-pink shrink-0 mt-0.5" />
                          <span><strong className="text-purple-200">Community Partners:</strong> {camp.community_partnerships.join(' · ')}</span>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-octo-navy/80 border border-octo-border/60 space-y-1.5">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 text-octo-purple" /> Recommended Channels
                        </div>
                        <ul className="space-y-1 text-octo-muted">
                          {camp.recommended_channels.map((ch, i) => (
                            <li key={i}>• {ch}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-octo-navy/80 border border-octo-border/60 space-y-1.5">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <BarChart3 className="w-3.5 h-3.5 text-octo-turquoise" /> Suggested Success Metrics
                        </div>
                        <ul className="space-y-1 text-octo-muted">
                          {camp.success_metrics.map((m, i) => (
                            <li key={i}>• {m}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-octo-pink/10 border border-octo-pink/30 space-y-1.5">
                        <div className="font-bold text-pink-200 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-octo-pink" /> Reputational Risks &amp; Guardrails
                        </div>
                        <ul className="space-y-1 text-pink-100/90">
                          {camp.reputational_risks.map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
