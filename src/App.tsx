import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Clock,
  Download,
  Globe2,
  KeyRound,
  LayoutDashboard,
  Map,
  Megaphone,
  Menu,
  Printer,
  RefreshCw,
  Scale,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from './api';
import { CampaignOpportunitiesSection } from './components/CampaignOpportunitiesSection';
import { CompetitorIntelligenceSection } from './components/CompetitorIntelligenceSection';
import { GeoAnalyticsSection } from './components/GeoAnalyticsSection';
import { PrintBriefingModal, SettingsModal } from './components/Modals';
import { OverviewSection } from './components/OverviewSection';
import { RegionalIntelligenceSection } from './components/RegionalIntelligenceSection';
import { StrategyAssistantSection } from './components/StrategyAssistantSection';
import type {
  ArticleRecord,
  CampaignOpportunity,
  CompetitorsResponse,
  GeoResponse,
  GlobalFilters,
  IntegrationStatus,
  NavSection,
  OverviewResponse,
  RegionsResponse,
} from './types';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'regional', label: 'Regional Intelligence', icon: Map },
  { id: 'geo', label: 'GEO Analytics', icon: Globe2 },
  { id: 'competitors', label: 'Competitor Intelligence', icon: Scale },
  { id: 'campaigns', label: 'Campaign Opportunities', icon: Megaphone },
  { id: 'assistant', label: 'AI Strategy Assistant', icon: Bot },
];

const REGION_OPTIONS = [
  'All',
  'London',
  'North West',
  'North East',
  'Yorkshire & Humber',
  'Midlands',
  'East Midlands',
  'West Midlands',
  'East of England',
  'South East',
  'South West',
  'Scotland',
  'Wales',
  'Northern Ireland',
];

const COMPETITOR_OPTIONS = [
  'All',
  'Octopus Energy',
  'British Gas',
  'OVO Energy',
  'EDF',
  'E.ON Next',
  'ScottishPower',
  'Other UK Suppliers',
];

const TOPIC_OPTIONS = [
  'All',
  'Energy bills & affordability',
  'Smart meters',
  'Heat pumps',
  'Electric vehicle charging',
  'Renewable energy',
  'Customer service',
  'Energy tariffs',
  'Energy poverty',
  'Government energy policy',
  'Consumer trust',
];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [filters, setFilters] = useState<GlobalFilters>({
    region: 'All',
    days: 30,
    competitor: 'All',
    topic: 'All',
  });
  const [includeIllustrativeGeo, setIncludeIllustrativeGeo] = useState<boolean>(false);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [articles, setArticles] = useState<ArticleRecord[]>([]);
  const [regions, setRegions] = useState<RegionsResponse | null>(null);
  const [geo, setGeo] = useState<GeoResponse | null>(null);
  const [competitors, setCompetitors] = useState<CompetitorsResponse | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignOpportunity[]>([]);
  const [campaignProvenance, setCampaignProvenance] = useState<string>('');
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [refreshBanner, setRefreshBanner] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [printOpen, setPrintOpen] = useState<boolean>(false);
  const [prefilledAssistantQuestion, setPrefilledAssistantQuestion] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, artRes, regRes, geoRes, compRes, campRes] = await Promise.all([
        api.getOverview(filters, includeIllustrativeGeo),
        api.getArticles({ ...filters, limit: 200 }),
        api.getRegions(filters),
        api.getGeo(includeIllustrativeGeo),
        api.getCompetitors(filters, includeIllustrativeGeo),
        api.getCampaigns(filters.region),
      ]);
      setOverview(ovRes);
      setArticles(artRes.articles);
      setRegions(regRes);
      setGeo(geoRes);
      setCompetitors(compRes);
      setCampaigns(campRes.campaigns);
      setCampaignProvenance(campRes.provenanceNote);
      setIntegrations(geoRes.integrations);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to fetch dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [filters, includeIllustrativeGeo]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    setRefreshBanner(null);
    try {
      const res = await api.refreshAll();
      await loadAll();
      setRefreshBanner(
        `Refreshed ${res.refreshRun.feeds_succeeded} live UK feeds: +${res.refreshRun.articles_added} new articles, ${res.refreshRun.duplicates_merged} duplicates merged, ${res.auditsUpdated} Wikipedia/GOV.UK audits updated.`,
      );
    } catch (e) {
      setRefreshBanner(e instanceof Error ? e.message : 'Manual refresh failed.');
    } finally {
      setRefreshing(false);
    }
  };

  const lastUpdatedStr = overview?.latestRefresh?.completed_at
    ? new Date(overview.latestRefresh.completed_at).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZoneName: 'short',
      })
    : 'Initialising live feeds...';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  const activeFiltersCount = [
    filters.region !== 'All',
    filters.days !== 30,
    filters.competitor !== 'All',
    filters.topic !== 'All',
  ].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-octo-bg text-octo-text flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-[272px] shrink-0 bg-octo-navy border-r border-octo-border/70 p-5 justify-between sticky top-0 h-screen no-print">
        <div className="space-y-6">
          {/* Brand Logo */}
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-octo-pink via-octo-purple to-octo-turquoise flex items-center justify-center shadow-lg">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-base font-extrabold tracking-tight text-white leading-none">
                  Octopus Intelligence
                </div>
                <div className="text-[11px] text-octo-turquoise font-medium mt-1">
                  Comms &amp; GEO Dashboard
                </div>
              </div>
            </div>
            <div className="text-[10px] leading-snug px-2.5 py-1.5 rounded-lg bg-octo-panel/90 border border-octo-border/60 text-octo-muted">
              Independent external proof of concept using public data · Not an official Octopus Energy product
            </div>
          </div>

          {/* Navigation */}
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-${item.id}`}
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                    active
                      ? 'bg-gradient-to-r from-octo-pink to-octo-purple text-white shadow-md'
                      : 'text-octo-muted hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Status & Settings */}
        <div className="space-y-3 pt-4 border-t border-octo-border/60">
          <div className="p-3 rounded-xl bg-octo-panel/80 border border-octo-border/60 text-[11px] space-y-1">
            <div className="flex items-center justify-between text-octo-muted">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-octo-turquoise" /> Auto-Refresh
              </span>
              <span className="font-mono text-octo-turquoise">Daily</span>
            </div>
            <div className="text-[10px] text-octo-muted font-mono truncate" title={lastUpdatedStr}>
              Last: {lastUpdatedStr}
            </div>
          </div>

          <button
            onClick={() => setSettingsOpen(true)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-octo-card border border-octo-border hover:border-octo-turquoise text-xs font-semibold text-white flex items-center justify-between transition"
          >
            <span className="inline-flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-octo-turquoise" /> AI API Settings
            </span>
            <span className="font-mono text-[11px] text-octo-muted">
              {integrations.filter((i) => i.configured).length}/4
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-sm flex no-print">
          <div className="w-72 bg-octo-navy h-full p-5 flex flex-col justify-between border-r border-octo-border">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="font-extrabold text-white">Octopus Intelligence</div>
                <button onClick={() => setMobileMenuOpen(false)} className="p-1 text-octo-muted hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveSection(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                        active ? 'bg-octo-pink text-white' : 'text-octo-muted hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                setSettingsOpen(true);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-octo-card border border-octo-border text-xs font-semibold text-white inline-flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4 text-octo-turquoise" /> Configure AI API Keys
            </button>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 bg-octo-bg/90 backdrop-blur-md border-b border-octo-border/60 px-4 sm:px-6 py-3.5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-octo-panel border border-octo-border text-white"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold text-white leading-tight">
                  {NAV_ITEMS.find((n) => n.id === activeSection)?.label}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-octo-muted">
                  <span className="inline-flex items-center gap-1 font-mono text-octo-turquoise">
                    <Clock className="w-3 h-3" /> Last updated: {lastUpdatedStr}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="btn-manual-refresh"
                onClick={handleManualRefresh}
                disabled={refreshing}
                className="px-3.5 py-2 rounded-xl bg-octo-turquoise hover:bg-teal-300 text-octo-bg text-xs font-bold transition inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                {refreshing ? 'Refreshing Feeds...' : 'Refresh Live Data'}
              </button>

              <a
                href={api.csvExportUrl(activeSection === 'geo' ? 'geo' : 'articles', filters, includeIllustrativeGeo)}
                className="px-3 py-2 rounded-xl bg-octo-panel border border-octo-border hover:border-octo-turquoise text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
              >
                <Download className="w-3.5 h-3.5 text-octo-turquoise" />
                Export CSV
              </a>

              <button
                id="btn-print-briefing"
                onClick={() => setPrintOpen(true)}
                className="px-3 py-2 rounded-xl bg-octo-panel border border-octo-border hover:border-octo-pink text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
              >
                <Printer className="w-3.5 h-3.5 text-octo-pink" />
                Print Briefing
              </button>
            </div>
          </div>

          {/* Global Filter Strip */}
          <div className="mt-3 pt-3 border-t border-octo-border/40 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 text-octo-muted font-medium mr-1">
              <SlidersHorizontal className="w-3.5 h-3.5 text-octo-purple" /> Filters:
            </span>

            <select
              aria-label="Filter by region"
              value={filters.region}
              onChange={(e) => setFilters((f) => ({ ...f, region: e.target.value }))}
              className="bg-octo-panel border border-octo-border rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-octo-turquoise"
            >
              {REGION_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r === 'All' ? 'All UK Regions' : r}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by date range"
              value={filters.days}
              onChange={(e) => setFilters((f) => ({ ...f, days: Number(e.target.value) }))}
              className="bg-octo-panel border border-octo-border rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-octo-turquoise"
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
              <option value={0}>All Stored History</option>
            </select>

            <select
              aria-label="Filter by supplier"
              value={filters.competitor}
              onChange={(e) => setFilters((f) => ({ ...f, competitor: e.target.value }))}
              className="bg-octo-panel border border-octo-border rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-octo-turquoise"
            >
              {COMPETITOR_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Suppliers' : c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by topic"
              value={filters.topic}
              onChange={(e) => setFilters((f) => ({ ...f, topic: e.target.value }))}
              className="bg-octo-panel border border-octo-border rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-octo-turquoise"
            >
              {TOPIC_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t === 'All' ? 'All 10 Energy Topics' : t}
                </option>
              ))}
            </select>

            {activeFiltersCount > 0 && (
              <button
                onClick={() => setFilters({ region: 'All', days: 30, competitor: 'All', topic: 'All' })}
                className="text-[11px] text-octo-pink hover:underline ml-1"
              >
                Reset ({activeFiltersCount})
              </button>
            )}
          </div>

          {refreshBanner && (
            <div className="mt-2.5 px-3.5 py-2 rounded-xl bg-octo-turquoise/15 border border-octo-turquoise/35 text-xs text-teal-100 flex items-center justify-between gap-2">
              <span>{refreshBanner}</span>
              <button onClick={() => setRefreshBanner(null)} className="text-teal-200 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </header>

        {/* Active Section Body */}
        <main className="p-4 sm:p-6 flex-1 max-w-[1440px] w-full mx-auto">
          {activeSection === 'overview' && (
            <OverviewSection
              overview={overview}
              articles={articles}
              loading={loading}
              error={error}
              includeIllustrative={includeIllustrativeGeo}
              onJumpToGeo={() => setActiveSection('geo')}
              onJumpToRegional={() => setActiveSection('regional')}
            />
          )}

          {activeSection === 'regional' && (
            <RegionalIntelligenceSection
              data={regions}
              loading={loading}
              error={error}
              onAskAboutRegion={(regionName) => {
                setPrefilledAssistantQuestion(`What communications opportunities are emerging in ${regionName}?`);
                setActiveSection('assistant');
              }}
            />
          )}

          {activeSection === 'geo' && (
            <GeoAnalyticsSection
              data={geo}
              loading={loading}
              error={error}
              includeIllustrative={includeIllustrativeGeo}
              onToggleIllustrative={setIncludeIllustrativeGeo}
              onOpenSettings={() => setSettingsOpen(true)}
              onRefreshGeo={loadAll}
            />
          )}

          {activeSection === 'competitors' && (
            <CompetitorIntelligenceSection data={competitors} loading={loading} error={error} />
          )}

          {activeSection === 'campaigns' && (
            <CampaignOpportunitiesSection
              campaigns={campaigns}
              provenanceNote={campaignProvenance}
              loading={loading}
              error={error}
            />
          )}

          {activeSection === 'assistant' && (
            <StrategyAssistantSection
              includeIllustrativeGeo={includeIllustrativeGeo}
              prefilledQuestion={prefilledAssistantQuestion}
              onConsumePrefilled={() => setPrefilledAssistantQuestion(null)}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        integrations={integrations}
        onClose={() => setSettingsOpen(false)}
        onUpdated={(updated) => {
          setIntegrations(updated);
          loadAll();
        }}
      />

      <PrintBriefingModal
        open={printOpen}
        overview={overview}
        competitors={competitors}
        campaigns={campaigns}
        onClose={() => setPrintOpen(false)}
      />
    </div>
  );
}
