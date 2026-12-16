export type SentimentLabel = 'Positive' | 'Neutral' | 'Negative';

export type CoverageType = 'direct_octopus' | 'competitor_focus' | 'industry_opportunity';

export type CitationCategory =
  | 'Corporate websites'
  | 'News publications'
  | 'Wikipedia'
  | 'Consumer review platforms'
  | 'Government and regulatory websites'
  | 'Independent comparison websites'
  | 'Industry publications';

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
  coverage_type: CoverageType;
  sentiment_score: number;
  sentiment_label: SentimentLabel;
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

export interface GeoCitation {
  url: string;
  domain: string;
  title?: string;
  category: CitationCategory;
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
  sentiment_label: SentimentLabel;
  accuracy_notes: string;
  competitors: string[];
  citations: GeoCitation[];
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
  source_breakdown: Record<CitationCategory, number>;
  top_external_domains: Array<{ domain: string; category: CitationCategory; count: number }>;
  audited_at: string;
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
    sentiment_label: SentimentLabel;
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

export interface IntegrationStatus {
  provider: 'gemini' | 'openai' | 'anthropic' | 'perplexity';
  displayName: string;
  model: string;
  configured: boolean;
  source: 'env' | 'settings' | 'none';
  maskedKey: string | null;
  supportsCitations: boolean;
}
