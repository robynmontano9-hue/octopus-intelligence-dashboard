import React, { useState } from 'react';
import { CheckCircle2, KeyRound, Printer, Shield, Trash2, X } from 'lucide-react';
import { api } from '../api';
import type {
  CampaignOpportunity,
  CompetitorsResponse,
  IntegrationStatus,
  OverviewResponse,
} from '../types';

export const SettingsModal: React.FC<{
  open: boolean;
  integrations: IntegrationStatus[];
  onClose: () => void;
  onUpdated: (integrations: IntegrationStatus[]) => void;
}> = ({ open, integrations, onClose, onUpdated }) => {
  const [draftKeys, setDraftKeys] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSave = async (provider: IntegrationStatus['provider'], clear = false) => {
    setSaving(provider);
    setStatusMsg(null);
    try {
      const res = await api.saveIntegration(provider, clear ? '' : draftKeys[provider] || '');
      onUpdated(res.integrations);
      setDraftKeys((prev) => ({ ...prev, [provider]: '' }));
      setStatusMsg(clear ? `Removed ${provider} API key from backend storage.` : `Saved ${provider} API key securely on backend.`);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Failed to save key.');
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="octo-surface rounded-2xl max-w-xl w-full p-6 space-y-4 border-octo-purple/50">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-octo-turquoise" />
              Secure Backend API Integrations
            </h3>
            <p className="text-xs text-octo-muted mt-1">
              Optional keys for live GEO prompt testing &amp; LLM strategy synthesis. Keys are stored only in the backend SQLite database or server environment variables and are never exposed in frontend code.
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-octo-muted hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          {integrations.map((integ) => (
            <div key={integ.provider} className="p-3.5 rounded-xl bg-octo-navy/90 border border-octo-border/70 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white">{integ.displayName}</div>
                  <div className="text-[11px] font-mono text-octo-muted">
                    Model: {integ.model} {integ.supportsCitations ? '· Web Citations Supported' : ''}
                  </div>
                </div>
                {integ.configured ? (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-octo-turquoise/20 text-octo-turquoise border border-octo-turquoise/40">
                    CONFIGURED ({integ.maskedKey})
                  </span>
                ) : (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-octo-muted border border-white/15">
                    NOT CONFIGURED
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={draftKeys[integ.provider] || ''}
                  onChange={(e) => setDraftKeys((prev) => ({ ...prev, [integ.provider]: e.target.value }))}
                  placeholder={`Paste ${integ.displayName} API key...`}
                  className="flex-1 bg-octo-bg border border-octo-border rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-octo-muted focus:outline-none focus:border-octo-turquoise"
                />
                <button
                  onClick={() => handleSave(integ.provider, false)}
                  disabled={saving === integ.provider || !(draftKeys[integ.provider] || '').trim()}
                  className="px-3 py-1.5 rounded-lg bg-octo-turquoise text-octo-bg text-xs font-bold disabled:opacity-40"
                >
                  Save
                </button>
                {integ.configured && integ.source === 'settings' && (
                  <button
                    onClick={() => handleSave(integ.provider, true)}
                    disabled={saving === integ.provider}
                    className="p-1.5 rounded-lg bg-octo-pink/20 text-octo-pink hover:bg-octo-pink/30"
                    title="Remove key"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {statusMsg && (
          <div className="p-2.5 rounded-lg bg-octo-turquoise/15 border border-octo-turquoise/35 text-xs text-teal-100 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-octo-turquoise shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="p-3 rounded-xl bg-octo-bg/80 border border-octo-border/50 text-[11px] text-octo-muted flex items-start gap-2">
          <Shield className="w-4 h-4 text-octo-purple shrink-0 mt-0.5" />
          <span>
            Without API keys, the dashboard runs fully on live public UK RSS feeds (Ofgem, DESNZ, Guardian, BBC, Energy Live News, Google News UK) plus live Wikipedia &amp; GOV.UK citation audits.
          </span>
        </div>
      </div>
    </div>
  );
};

export const PrintBriefingModal: React.FC<{
  open: boolean;
  overview: OverviewResponse | null;
  competitors: CompetitorsResponse | null;
  campaigns: CampaignOpportunity[];
  onClose: () => void;
}> = ({ open, overview, competitors, campaigns, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6 overflow-y-auto">
      <div className="bg-white text-slate-900 rounded-2xl max-w-4xl w-full p-8 space-y-6 max-h-[85vh] overflow-y-auto print-card shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-pink-600">
              Independent Speculative Prototype — Not an Official Octopus Energy Product
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
              Octopus Intelligence: Executive Communications &amp; GEO Briefing
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Generated {new Date().toLocaleString('en-GB')} · Grounded in live SQLite UK public media &amp; regulatory database
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 no-print">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" /> Print / Save PDF
            </button>
            <button onClick={onClose} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {overview && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Live UK Articles</div>
              <div className="text-2xl font-bold font-mono">{overview.kpis.totalArticles}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Direct Octopus Mentions</div>
              <div className="text-2xl font-bold font-mono text-pink-600">{overview.kpis.directOctopusCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">PR Opportunity Stories</div>
              <div className="text-2xl font-bold font-mono text-teal-700">{overview.kpis.industryOpportunityCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Negative Risk Alerts</div>
              <div className="text-2xl font-bold font-mono text-rose-600">{overview.kpis.negativeRiskCount}</div>
            </div>
          </div>
        )}

        {overview && overview.topRisks.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">Top Emerging Reputational &amp; Industry Risks (Live Sources)</h3>
            <ul className="space-y-1.5 text-xs">
              {overview.topRisks.map((r) => (
                <li key={r.id} className="border-l-2 border-pink-500 pl-3">
                  <strong>{r.title}</strong> — {r.publication} ({r.published_at.slice(0, 10)}, {r.region})
                </li>
              ))}
            </ul>
          </div>
        )}

        {competitors && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">Competitor Media Share &amp; Public Authority</h3>
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1.5">Supplier</th>
                  <th className="py-1.5">Mentions</th>
                  <th className="py-1.5">Share of Voice</th>
                  <th className="py-1.5">Sentiment</th>
                  <th className="py-1.5">GOV.UK Records</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {competitors.comparison.slice(0, 6).map((c) => (
                  <tr key={c.supplier}>
                    <td className="py-1.5 font-semibold">{c.supplier}</td>
                    <td className="py-1.5 font-mono">{c.mediaMentions}</td>
                    <td className="py-1.5 font-mono">{c.shareOfVoice}%</td>
                    <td className="py-1.5 font-mono">{c.sentimentLabel} ({c.avgSentiment})</td>
                    <td className="py-1.5 font-mono">{c.govukResultsCount ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {campaigns.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">Priority Regional Campaign Recommendations (AI-Synthesised)</h3>
            <div className="space-y-2.5 text-xs">
              {campaigns.slice(0, 3).map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="font-bold text-slate-900">
                    {c.title} — <span className="text-teal-700">{c.target_region}</span>
                  </div>
                  <div className="text-slate-600 mt-0.5">Headline: “{c.example_headline}”</div>
                  <div className="text-slate-500 mt-1">Target Publications: {c.relevant_publications.slice(0, 2).join('; ')}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
