export type NavSection =
  | 'overview'
  | 'regional'
  | 'geo'
  | 'competitors'
  | 'campaigns'
  | 'assistant';

export interface GlobalFilters {
  region: string;
  days: number;
  competitor: string;
  topic: string;
}

export interface ArticleRecord {
  id: number;
  canonical_url: string;
  title: string;
  publication: string;
  published_at: string;
  region: string;
  regions: string[];
  topics: string[];
  competitors: string[];
  mentions_octopus: boolean;
  coverage_type: 'direct_octopus' | 'competitor_focus' | 'industry_opportunity';
  sentiment_score: number;
  sentiment_label: 'Positive' | 'Neutral' | 'Negative';
  summary: string;
  summary_source: 'extractive_nlp' | 'llm_api';
  source_feed: string;
  duplicate_count: number;
  created_at: string;
}

export interface RefreshRunRecord {
  id: number;
  started_at: string;
  completed_at: string;
  status: 'success' | 'partial' | 'error';
  articles_fetched: number;
  articles_added: number;
  duplicates_merged: number;
  feeds_succeeded: number;
  feeds_failed: number;
  notes: string;
}

export interface OverviewResponse {
  kpis: {
    totalArticles: number;
    directOctopusCount: number;
    competitorFocusCount: number;
    industryOpportunityCount: number;
    negativeRiskCount: number;
    avgSentiment: number;
    octopusSentiment: number;
    geoMentionRate: number | null;
    liveGeoRunsCount: number;
    totalGeoRunsShown: number;
    duplicatesMergedTotal: number;
  };
  timeline: Array<{ date: string; octopus: number; competitors: number; industry: number }>;
  topicCounts: Array<{ topic: string; total: number; octopus: number; negative: number }>;
  topRisks: ArticleRecord[];
  topOctopusCoverage: ArticleRecord[];
  latestRefresh: RefreshRunRecord | null;
  feedSources: string[];
}

export interface RegionItem {
  id: string;
  itl1Code: string;
  geoJsonName: string;
  displayName: string;
  groupName: string;
  lat: number;
  lng: number;
  localPublications: Array<{ name: string; type: string; desk: string; url: string }>;
  publicPolicies: string[];
  renewableFocus: string[];
  communityPartners: string[];
  metrics: {
    totalCoverage: number;
    octopusMentions: number;
    competitorMentions: number;
    affordabilityMentions: number;
    renewableMentions: number;
    avgSentiment: number;
    sentimentLabel: 'Positive' | 'Neutral' | 'Negative';
    opportunityScore: number;
  };
  emergingConcerns: string[];
  recommendedPR: string[];
  recentArticles: ArticleRecord[];
}

export interface RegionsResponse {
  regions: RegionItem[];
  nationalArticlesCount: number;
  methodology: string;
}

export interface IntegrationStatus {
  provider: 'gemini' | 'openai' | 'anthropic' | 'perplexity';
  displayName: string;
  model: string;
  configured: boolean;
  source: 'env' | 'settings' | 'none';
  maskedKey: string | null;
  supportsCitations: boolean;
}

export interface GeoRunRecord {
  id: number;
  prompt_id: string;
  prompt_text: string;
  topic: string;
  platform: 'Gemini' | 'OpenAI' | 'Claude' | 'Perplexity';
  model: string;
  tested_at: string;
  data_mode: 'live_api' | 'illustrative_benchmark';
  response_text: string;
  octopus_mentioned: boolean;
  octopus_recommended: boolean;
  sentiment_score: number;
  sentiment_label: 'Positive' | 'Neutral' | 'Negative';
  accuracy_notes: string;
  competitors: string[];
  citations: Array<{ url: string; domain: string; title?: string; category: string }>;
}

export interface PublicCitationAuditRecord {
  id: number;
  entity_name: string;
  wikipedia_title: string;
  wikipedia_url: string;
  wikipedia_bytes: number;
  wikipedia_last_edited: string;
  wikipedia_sections_count: number;
  govuk_results_count: number;
  news_mentions_count: number;
  source_breakdown: Record<string, number>;
  top_external_domains: Array<{ domain: string; category: string; count: number }>;
  audited_at: string;
}

export interface GeoResponse {
  corePrompts: Array<{ id: string; prompt: string; topic: string }>;
  integrations: IntegrationStatus[];
  summary: {
    totalRuns: number;
    liveRunsCount: number;
    illustrativeRunsCount: number;
    mentionFreq: number | null;
    recommendationFreq: number | null;
    avgSentiment: number | null;
  };
  platformSummary: Array<{
    platform: string;
    configured: boolean;
    model: string;
    totalRuns: number;
    liveRuns: number;
    mentionRate: number | null;
    recommendationRate: number | null;
    avgSentiment: number | null;
  }>;
  visibilityTrend: Array<{
    date: string;
    mentionRate: number;
    recommendationRate: number;
    runs: number;
    liveOnly: boolean;
  }>;
  aiShareOfVoice: Array<{ supplier: string; mentions: number; pct: number }>;
  runs: GeoRunRecord[];
  citationGap: {
    categoryBreakdown: Array<{ category: string; count: number }>;
    publicAudits: PublicCitationAuditRecord[];
    gaps: Array<{
      id: string;
      question: string;
      topic: string;
      leadingCompetitors: string[];
      octopusVisibilityStatus: 'Strong' | 'Contested' | 'Gap Identified';
      evidenceSource: string;
      likelyCauses: string[];
      ethicalRecommendations: string[];
    }>;
    ethicalPolicyNote: string;
  };
}

export interface CompetitorComparisonItem {
  supplier: string;
  isOctopus: boolean;
  mediaMentions: number;
  shareOfVoice: number;
  avgSentiment: number;
  sentimentLabel: 'Positive' | 'Neutral' | 'Negative';
  aiVisibilityPct: number | null;
  aiRunsCount: number;
  wikipediaBytes: number | null;
  govukResultsCount: number | null;
  dominantTopics: string[];
  recentHeadlines: Array<{
    title: string;
    publication: string;
    url: string;
    published_at: string;
    sentiment_label: string;
  }>;
}

export interface CompetitorsResponse {
  comparison: CompetitorComparisonItem[];
  geoModeLabel: string;
  methodology: Record<string, string>;
}

export interface CampaignOpportunity {
  id: string;
  title: string;
  target_region: string;
  target_audience: string;
  consumer_insight: string;
  suggested_angle: string;
  supporting_articles: Array<{
    id: number;
    title: string;
    publication: string;
    published_at: string;
    url: string;
    sentiment_label: 'Positive' | 'Neutral' | 'Negative';
  }>;
  supporting_geo_gap?: string;
  relevant_publications: string[];
  community_partnerships: string[];
  recommended_channels: string[];
  example_headline: string;
  success_metrics: string[];
  reputational_risks: string[];
  priority_score: number;
  generation_mode: 'live_grounded_synthesis' | 'llm_api';
  generated_at: string;
}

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
