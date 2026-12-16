import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  KeyRound,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';
import type { GeoResponse, IntegrationStatus } from '../types';

interface Props {
  data: GeoResponse | null;
  loading: boolean;
  error: string | null;
  includeIllustrative: boolean;
  onToggleIllustrative: (val: boolean) => void;
  onOpenSettings: () => void;
  onRefreshGeo: () => Promise<void>;
}

export const GeoAnalyticsSection: React.FC<Props> = ({
  data,
  loading,
  error,
  includeIllustrative,
  onToggleIllustrative,
  onOpenSettings,
  onRefreshGeo,
}) => {
  const [selectedPromptId, setSelectedPromptId] = useState<string>('best-uk-supplier');
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [selectedProvider, setSelectedProvider] = useState<IntegrationStatus['provider']>('gemini');
  const [runningPrompt, setRunningPrompt] = useState<boolean>(false);
  const [runningAudit, setRunningAudit] = useState<boolean>(false);
  const [runFeedback, setRunFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [expandedRunId, setExpandedRunId] = useState<number | null>(null);

  if (loading && !data) {
    return <div className="octo-surface rounded-2xl p-8 animate-pulse h-96" />;
  }
  if (error || !data) {
    return (
      <div className="octo-surface rounded-2xl p-6 text-pink-200 text-sm">
        Failed to load GEO analytics: {error}
      </div>
    );
  }

  const configuredProviders = data.integrations.filter((i) => i.configured);

  const handleRunLivePrompt = async () => {
    setRunFeedback(null);
    const chosenCore = data.corePrompts.find((p) => p.id === selectedPromptId);
    const promptText = customPrompt.trim() || chosenCore?.prompt || '';
    if (!promptText) return;

    setRunningPrompt(true);
    try {
      const res = await api.runGeoPrompt({
        provider: selectedProvider,
        promptId: customPrompt.trim() ? `custom-${Date.now()}` : chosenCore?.id,
        promptText,
        topic: chosenCore?.topic || 'Consumer trust',
      });
      setRunFeedback({
        type: 'ok',
        text: `Live ${res.run.platform} (${res.run.model}) test saved to SQLite! Octopus mentioned: ${res.run.octopus_mentioned ? 'Yes' : 'No'}.`,
      });
      setCustomPrompt('');
      await onRefreshGeo();
    } catch (e) {
      setRunFeedback({
        type: 'err',
        text: e instanceof Error ? e.message : 'Live GEO run failed.',
      });
    } finally {
      setRunningPrompt(false);
    }
  };

  const handleRunPublicAudit = async () => {
    setRunningAudit(true);
    try {
      await api.runPublicCitationAudit();
      await onRefreshGeo();
    } finally {
      setRunningAudit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Honesty & Data Provenance Banner */}
      <div className="octo-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-octo-purple/40">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-white">Generative Engine Optimisation (GEO) Analytics</h2>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-octo-turquoise/15 text-octo-turquoise border border-octo-turquoise/30">
              {data.summary.liveRunsCount} Verified Live AI Runs
            </span>
            {includeIllustrative && (
              <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/40">
                ILLUSTRATIVE BENCHMARK SHOWN
              </span>
            )}
          </div>
          <p className="text-xs text-octo-muted max-w-3xl">
            Zero-fabrication guarantee: AI platform tests only execute when authorised API keys are configured on the secure backend. Public Wikipedia &amp; GOV.UK authority audits below always run live without keys.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-octo-navy border border-octo-border text-xs text-octo-text cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeIllustrative}
              onChange={(e) => onToggleIllustrative(e.target.checked)}
              className="accent-octo-pink rounded"
            />
            <span>Show Illustrative Benchmark</span>
          </label>
          <button
            onClick={onOpenSettings}
            className="px-3.5 py-2 rounded-xl bg-octo-pink hover:bg-pink-500 text-white text-xs font-semibold transition inline-flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Configure AI API Keys ({configuredProviders.length}/4)
          </button>
        </div>
      </div>

      {/* Platform Status Cards + Live Prompt Runner */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 octo-surface rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">AI Platform Integration Status</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {data.platformSummary.map((p) => (
              <div
                key={p.platform}
                className="p-3.5 rounded-xl bg-octo-navy/85 border border-octo-border/70 flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-white">{p.platform}</div>
                    <div className="text-[11px] font-mono text-octo-muted">{p.model}</div>
                  </div>
                  {p.configured ? (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-octo-turquoise/20 text-octo-turquoise border border-octo-turquoise/40 whitespace-nowrap shrink-0">
                      CONNECTED
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-octo-muted border border-white/15 whitespace-nowrap shrink-0">
                      NOT CONNECTED
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-octo-border/40 text-xs">
                  <div>
                    <div className="text-[10px] text-octo-muted">Mentions</div>
                    <div className="font-mono font-bold text-white">
                      {p.mentionRate !== null ? `${p.mentionRate}%` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-octo-muted">Recomm.</div>
                    <div className="font-mono font-bold text-octo-turquoise">
                      {p.recommendationRate !== null ? `${p.recommendationRate}%` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-octo-muted">Runs</div>
                    <div className="font-mono font-bold text-purple-200">{p.totalRuns}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Prompt Runner */}
        <div className="xl:col-span-5 octo-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-octo-pink" /> Run Live GEO Consumer Test
            </h3>
          </div>
          <p className="text-xs text-octo-muted">
            Execute a real prompt against a connected AI provider and persist the verbatim response, brand mentions, and citations to SQLite.
          </p>

          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] text-octo-muted block mb-1">Select Core Consumer Prompt</label>
              <select
                value={selectedPromptId}
                onChange={(e) => setSelectedPromptId(e.target.value)}
                className="w-full bg-octo-navy border border-octo-border rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-octo-turquoise"
              >
                {data.corePrompts.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.prompt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] text-octo-muted block mb-1">Or Enter Custom UK Consumer Question</label>
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="e.g., Is Intelligent Octopus Go worth it in Scotland?"
                className="w-full bg-octo-navy border border-octo-border rounded-xl px-3 py-2 text-xs text-white placeholder:text-octo-muted focus:outline-none focus:border-octo-turquoise"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value as IntegrationStatus['provider'])}
                className="flex-1 bg-octo-navy border border-octo-border rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-octo-turquoise"
              >
                {data.integrations.map((i) => (
                  <option key={i.provider} value={i.provider}>
                    {i.displayName} {i.configured ? '(Connected)' : '(Key Required)'}
                  </option>
                ))}
              </select>

              <button
                onClick={handleRunLivePrompt}
                disabled={runningPrompt}
                className="px-4 py-2 rounded-xl bg-octo-turquoise hover:bg-teal-300 text-octo-bg text-xs font-bold transition inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                {runningPrompt ? 'Running...' : 'Run Live Test'}
              </button>
            </div>

            {runFeedback && (
              <div
                className={`p-3 rounded-xl text-xs border ${
                  runFeedback.type === 'ok'
                    ? 'bg-octo-turquoise/15 border-octo-turquoise/40 text-teal-100'
                    : 'bg-octo-pink/15 border-octo-pink/40 text-pink-100'
                }`}
              >
                {runFeedback.text}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* GEO Charts: AI Share of Voice & Visibility Over Time */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="octo-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-bold text-white">AI Share of Voice Across Consumer Prompts</h3>
              <p className="text-xs text-octo-muted">Percentage of stored GEO answers mentioning each supplier</p>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-octo-muted">
              {data.summary.totalRuns} runs
            </span>
          </div>
          <div className="h-60">
            {data.summary.totalRuns > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.aiShareOfVoice} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(183,148,246,0.12)" />
                  <XAxis
                    dataKey="supplier"
                    interval={0}
                    tick={{ fill: '#E5DEFF', fontSize: 10 }}
                    tickFormatter={(v: string) => v.replace(' Energy', '')}
                  />
                  <YAxis tick={{ fill: '#B4A9D6', fontSize: 11 }} domain={[0, 100]} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#140536',
                      border: '1px solid rgba(183,148,246,0.3)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="pct" name="AI Mention Rate %" fill="#FF2A85" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 text-xs text-octo-muted gap-2">
                <AlertCircle className="w-6 h-6 text-octo-purple" />
                <p>No live AI API runs recorded yet. Connect an API key above or enable <strong>Show Illustrative Benchmark</strong> to preview the multi-platform charts.</p>
              </div>
            )}
          </div>
        </div>

        <div className="octo-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-bold text-white">Octopus AI Visibility &amp; Recommendation Trend</h3>
              <p className="text-xs text-octo-muted">Historical SQLite tracking of mention % vs. recommendation %</p>
            </div>
          </div>
          <div className="h-60">
            {data.visibilityTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.visibilityTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(183,148,246,0.12)" />
                  <XAxis dataKey="date" tick={{ fill: '#B4A9D6', fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                  <YAxis tick={{ fill: '#B4A9D6', fontSize: 11 }} domain={[0, 100]} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#140536',
                      border: '1px solid rgba(183,148,246,0.3)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Line type="monotone" dataKey="mentionRate" name="Mention Rate %" stroke="#00E5C3" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="recommendationRate" name="Recommendation Rate %" stroke="#FF2A85" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-octo-muted text-center px-6">
                Historical trend points populate automatically as live GEO tests run over time (or toggle Illustrative Benchmark to preview).
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recorded GEO Prompt Responses Inspector */}
      <div className="octo-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">Tested Consumer Prompts &amp; Verbatim Model Outputs</h3>
            <p className="text-xs text-octo-muted">Click any row to inspect the full prompt, response text, model, testing date, accuracy notes, and citations</p>
          </div>
        </div>

        {data.runs.length === 0 ? (
          <div className="p-6 rounded-xl bg-octo-navy/70 border border-octo-border text-xs text-octo-muted text-center">
            No live AI prompt runs stored yet. Configure Gemini, OpenAI, Anthropic, or Perplexity in API Settings to execute real tests, or enable the Illustrative Benchmark toggle to inspect sample structure.
          </div>
        ) : (
          <div className="space-y-2.5">
            {data.runs.map((run) => {
              const open = expandedRunId === run.id;
              return (
                <div key={run.id} className="rounded-xl bg-octo-navy/80 border border-octo-border/70 p-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {run.data_mode === 'live_api' ? (
                          <span className="px-2 py-0.5 rounded-full bg-octo-turquoise/20 text-octo-turquoise border border-octo-turquoise/40 font-mono">
                            VERIFIED LIVE API
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/40 font-mono">
                            ILLUSTRATIVE BENCHMARK — NOT LIVE AI
                          </span>
                        )}
                        <span className="font-mono text-purple-200">{run.platform} · {run.model}</span>
                        <span className="text-octo-muted font-mono">{run.tested_at.slice(0, 10)}</span>
                      </div>
                      <div className="text-sm font-semibold text-white">{run.prompt_text}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs px-2.5 py-1 rounded-lg border font-medium ${
                          run.octopus_recommended
                            ? 'bg-octo-turquoise/15 text-octo-turquoise border-octo-turquoise/35'
                            : run.octopus_mentioned
                              ? 'bg-octo-purple/20 text-purple-200 border-octo-purple/35'
                              : 'bg-octo-pink/15 text-octo-pink border-octo-pink/35'
                        }`}
                      >
                        {run.octopus_recommended
                          ? 'Recommended'
                          : run.octopus_mentioned
                            ? 'Mentioned (Not #1)'
                            : 'Omitted'}
                      </span>
                      <button
                        onClick={() => setExpandedRunId(open ? null : run.id)}
                        className="px-2.5 py-1 rounded-lg bg-octo-card border border-octo-border text-xs text-octo-muted hover:text-white inline-flex items-center gap-1"
                      >
                        {open ? 'Hide' : 'Inspect'}
                        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {open && (
                    <div className="mt-3 pt-3 border-t border-octo-border/50 space-y-3 text-xs">
                      <div className="p-3 rounded-lg bg-octo-bg/70 border border-octo-border/50 text-octo-text leading-relaxed whitespace-pre-wrap">
                        {run.response_text}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-2.5 rounded-lg bg-octo-panel/60 border border-octo-border/40">
                          <span className="text-[11px] uppercase tracking-wider text-octo-muted block mb-1">Accuracy &amp; Brand Check</span>
                          <p className="text-octo-text">{run.accuracy_notes}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-octo-panel/60 border border-octo-border/40">
                          <span className="text-[11px] uppercase tracking-wider text-octo-muted block mb-1">
                            Citations ({run.citations.length}) · Competitors: {run.competitors.join(', ') || 'None'}
                          </span>
                          {run.citations.length > 0 ? (
                            <ul className="space-y-1">
                              {run.citations.map((c, idx) => (
                                <li key={idx}>
                                  <a href={c.url} target="_blank" rel="noreferrer" className="text-octo-turquoise hover:underline inline-flex items-center gap-1">
                                    {c.domain} <span className="text-octo-muted">({c.category})</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-octo-muted">No inline citations returned by this model endpoint.</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 5: AI Citation & Content Gap Analysis (100% Live Public Audit!) */}
      <div className="octo-surface rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-octo-turquoise" />
              <h2 className="text-lg font-bold text-white">AI Citation &amp; Content Gap Analysis</h2>
              <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-octo-turquoise/15 text-octo-turquoise border border-octo-turquoise/30">
                LIVE WIKIPEDIA + GOV.UK AUDIT
              </span>
            </div>
            <p className="text-xs text-octo-muted mt-1">
              Measures real publicly available sources AI systems rely on (Wikipedia depth, GOV.UK regulatory index, live news &amp; citation categories) and identifies ethical content actions.
            </p>
          </div>
          <button
            onClick={handleRunPublicAudit}
            disabled={runningAudit}
            className="px-3.5 py-2 rounded-xl bg-octo-card border border-octo-border hover:border-octo-turquoise text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningAudit ? 'animate-spin' : ''}`} />
            {runningAudit ? 'Auditing Public Sources...' : 'Re-run Live Public Audit'}
          </button>
        </div>

        {/* Citation Categories Chart + Live Authority Table */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 rounded-xl bg-octo-navy/80 border border-octo-border/60 p-4">
            <h3 className="text-sm font-bold text-white mb-1">Octopus Energy Source Ecosystem by Category</h3>
            <p className="text-[11px] text-octo-muted mb-3">
              Categorised across all 7 AI reliance buckets (from live Wikipedia external refs, GOV.UK, live RSS &amp; GEO citations)
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.citationGap.categoryBreakdown} layout="vertical" margin={{ top: 0, right: 12, left: 6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(183,148,246,0.1)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#B4A9D6', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={150}
                    tick={{ fill: '#E5DEFF', fontSize: 10.5 }}
                    tickFormatter={(v: string) => (v.length > 24 ? `${v.slice(0, 23)}…` : v)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#140536',
                      border: '1px solid rgba(183,148,246,0.3)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Indexed References" fill="#00E5C3" radius={[0, 5, 5, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="xl:col-span-7 rounded-xl bg-octo-navy/80 border border-octo-border/60 p-4 overflow-x-auto">
            <h3 className="text-sm font-bold text-white mb-1">Live Public Authority Footprint (Zero-Key Real APIs)</h3>
            <p className="text-[11px] text-octo-muted mb-3">
              Retrieved live from Wikipedia MediaWiki API, GOV.UK Search API, and our deduplicated UK RSS database
            </p>
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] uppercase tracking-wider text-octo-muted border-b border-octo-border/60">
                <tr>
                  <th className="py-2 pr-3">Supplier</th>
                  <th className="py-2 px-3">Wikipedia Size</th>
                  <th className="py-2 px-3">Sections</th>
                  <th className="py-2 px-3">GOV.UK Records</th>
                  <th className="py-2 px-3">Live News</th>
                  <th className="py-2 pl-3">Last Wiki Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-octo-border/40">
                {data.citationGap.publicAudits.map((row) => (
                  <tr key={row.entity_name} className={row.entity_name === 'Octopus Energy' ? 'bg-octo-pink/10' : ''}>
                    <td className="py-2.5 pr-3 font-semibold text-white">
                      <a href={row.wikipedia_url} target="_blank" rel="noreferrer" className="hover:text-octo-turquoise inline-flex items-center gap-1">
                        {row.entity_name}
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </a>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-octo-turquoise">
                      {(row.wikipedia_bytes / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-2.5 px-3 font-mono">{row.wikipedia_sections_count}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-purple-200">{row.govuk_results_count}</td>
                    <td className="py-2.5 px-3 font-mono">{row.news_mentions_count}</td>
                    <td className="py-2.5 pl-3 font-mono text-octo-muted">{row.wikipedia_last_edited.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Content Gaps & Ethical GEO Recommendations */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Consumer Questions Where Competitors Outperform Octopus Energy</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.citationGap.gaps.map((gap) => (
              <div key={gap.id} className="rounded-xl bg-octo-navy/80 border border-octo-border/70 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-octo-muted">{gap.topic}</span>
                    <h4 className="text-sm font-bold text-white mt-0.5">{gap.question}</h4>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${
                      gap.octopusVisibilityStatus === 'Gap Identified'
                        ? 'bg-octo-pink/20 text-pink-200 border-octo-pink/40'
                        : 'bg-amber-400/20 text-amber-200 border-amber-400/40'
                    }`}
                  >
                    {gap.octopusVisibilityStatus}
                  </span>
                </div>

                <p className="text-xs text-octo-muted leading-relaxed">
                  <strong className="text-white">Competitors leading:</strong> {gap.leadingCompetitors.join(', ')} — {gap.evidenceSource}
                </p>

                <div className="text-xs space-y-1">
                  <div className="font-semibold text-purple-200">Root Causes:</div>
                  {gap.likelyCauses.map((c, i) => (
                    <div key={i} className="text-octo-muted">• {c}</div>
                  ))}
                </div>

                <div className="text-xs space-y-1 pt-2 border-t border-octo-border/50">
                  <div className="font-semibold text-octo-turquoise flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ethical GEO &amp; Earned Media Actions:
                  </div>
                  {gap.ethicalRecommendations.map((r, i) => (
                    <div key={i} className="text-octo-text">• {r}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-xl bg-octo-turquoise/10 border border-octo-turquoise/30 text-xs text-teal-100 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-octo-turquoise shrink-0 mt-0.5" />
            <span>{data.citationGap.ethicalPolicyNote}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
