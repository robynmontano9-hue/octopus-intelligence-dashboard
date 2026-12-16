import type {
  ArticleRecord,
  AssistantResponse,
  CampaignOpportunity,
  CompetitorsResponse,
  GeoResponse,
  GeoRunRecord,
  GlobalFilters,
  IntegrationStatus,
  OverviewResponse,
  RefreshRunRecord,
  RegionsResponse,
} from './types';

function qs(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed with HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  getOverview(filters: GlobalFilters, includeIllustrative: boolean) {
    return jsonFetch<OverviewResponse>(
      `/api/overview${qs({
        region: filters.region,
        days: filters.days,
        competitor: filters.competitor,
        topic: filters.topic,
        includeIllustrative,
      })}`,
    );
  },

  getArticles(
    filters: GlobalFilters & { coverageType?: string; sentiment?: string; search?: string; limit?: number },
  ) {
    return jsonFetch<{ total: number; articles: ArticleRecord[]; latestRefresh: RefreshRunRecord | null }>(
      `/api/articles${qs({
        region: filters.region,
        days: filters.days,
        competitor: filters.competitor,
        topic: filters.topic,
        coverageType: filters.coverageType,
        sentiment: filters.sentiment,
        search: filters.search,
        limit: filters.limit,
      })}`,
    );
  },

  getRegions(filters: GlobalFilters) {
    return jsonFetch<RegionsResponse>(
      `/api/regions${qs({
        days: filters.days,
        competitor: filters.competitor,
        topic: filters.topic,
      })}`,
    );
  },

  getCompetitors(filters: GlobalFilters, includeIllustrative: boolean) {
    return jsonFetch<CompetitorsResponse>(
      `/api/competitors${qs({
        region: filters.region,
        days: filters.days,
        topic: filters.topic,
        includeIllustrative,
      })}`,
    );
  },

  getGeo(includeIllustrative: boolean) {
    return jsonFetch<GeoResponse>(`/api/geo${qs({ includeIllustrative })}`);
  },

  runGeoPrompt(payload: {
    provider: IntegrationStatus['provider'];
    promptId?: string;
    promptText: string;
    topic?: string;
  }) {
    return jsonFetch<{ ok: boolean; run: GeoRunRecord }>('/api/geo/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  runPublicCitationAudit() {
    return jsonFetch<{ ok: boolean }>('/api/citations/audit', { method: 'POST' });
  },

  getCampaigns(region: string) {
    return jsonFetch<{ campaigns: CampaignOpportunity[]; provenanceNote: string }>(
      `/api/campaigns${qs({ region })}`,
    );
  },

  askAssistant(question: string, includeIllustrativeGeo: boolean) {
    return jsonFetch<AssistantResponse>('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, includeIllustrativeGeo }),
    });
  },

  refreshAll() {
    return jsonFetch<{
      ok: boolean;
      refreshRun: RefreshRunRecord;
      auditsUpdated: number;
      nextScheduledRefresh: string;
    }>('/api/refresh', { method: 'POST' });
  },

  getIntegrations() {
    return jsonFetch<{ integrations: IntegrationStatus[] }>('/api/settings/integrations');
  },

  saveIntegration(provider: IntegrationStatus['provider'], apiKey: string) {
    return jsonFetch<{ ok: boolean; integrations: IntegrationStatus[] }>('/api/settings/integrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, apiKey }),
    });
  },

  csvExportUrl(type: 'articles' | 'geo', filters: GlobalFilters, includeIllustrative: boolean) {
    return `/api/export/csv${qs({
      type,
      region: filters.region,
      days: filters.days,
      competitor: filters.competitor,
      topic: filters.topic,
      includeIllustrative,
    })}`;
  },
};
