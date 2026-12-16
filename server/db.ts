import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  ArticleRecord,
  GeoRunRecord,
  PublicCitationAuditRecord,
  RefreshRunRecord,
} from './types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'octopus-intelligence.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    canonical_url TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    title_norm TEXT NOT NULL,
    publication TEXT NOT NULL,
    published_at TEXT NOT NULL,
    region TEXT NOT NULL,
    regions_json TEXT NOT NULL,
    topics_json TEXT NOT NULL,
    competitors_json TEXT NOT NULL,
    mentions_octopus INTEGER NOT NULL DEFAULT 0,
    coverage_type TEXT NOT NULL,
    sentiment_score REAL NOT NULL,
    sentiment_label TEXT NOT NULL,
    summary TEXT NOT NULL,
    summary_source TEXT NOT NULL DEFAULT 'extractive_nlp',
    source_feed TEXT NOT NULL,
    duplicate_count INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published_at DESC);
  CREATE INDEX IF NOT EXISTS idx_articles_region ON articles(region);
  CREATE INDEX IF NOT EXISTS idx_articles_coverage ON articles(coverage_type);

  CREATE TABLE IF NOT EXISTS refresh_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT NOT NULL,
    completed_at TEXT NOT NULL,
    status TEXT NOT NULL,
    articles_fetched INTEGER NOT NULL,
    articles_added INTEGER NOT NULL,
    duplicates_merged INTEGER NOT NULL,
    feeds_succeeded INTEGER NOT NULL,
    feeds_failed INTEGER NOT NULL,
    notes TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS geo_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    prompt_id TEXT NOT NULL,
    prompt_text TEXT NOT NULL,
    topic TEXT NOT NULL,
    platform TEXT NOT NULL,
    model TEXT NOT NULL,
    tested_at TEXT NOT NULL,
    data_mode TEXT NOT NULL,
    response_text TEXT NOT NULL,
    octopus_mentioned INTEGER NOT NULL,
    octopus_recommended INTEGER NOT NULL,
    sentiment_score REAL NOT NULL,
    sentiment_label TEXT NOT NULL,
    accuracy_notes TEXT NOT NULL,
    competitors_json TEXT NOT NULL,
    citations_json TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_geo_tested ON geo_runs(tested_at DESC);
  CREATE INDEX IF NOT EXISTS idx_geo_mode ON geo_runs(data_mode);

  CREATE TABLE IF NOT EXISTS public_citation_audits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_name TEXT UNIQUE NOT NULL,
    wikipedia_title TEXT NOT NULL,
    wikipedia_url TEXT NOT NULL,
    wikipedia_bytes INTEGER NOT NULL,
    wikipedia_last_edited TEXT NOT NULL,
    wikipedia_sections_count INTEGER NOT NULL,
    govuk_results_count INTEGER NOT NULL,
    news_mentions_count INTEGER NOT NULL,
    source_breakdown_json TEXT NOT NULL,
    top_external_domains_json TEXT NOT NULL,
    audited_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

export function getSetting(key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

export function deleteSetting(key: string): void {
  db.prepare('DELETE FROM settings WHERE key = ?').run(key);
}

export function mapArticleRow(row: Record<string, unknown>): ArticleRecord {
  return {
    id: Number(row.id),
    canonical_url: String(row.canonical_url),
    title: String(row.title),
    publication: String(row.publication),
    published_at: String(row.published_at),
    region: String(row.region),
    regions: JSON.parse(String(row.regions_json || '[]')),
    topics: JSON.parse(String(row.topics_json || '[]')),
    competitors: JSON.parse(String(row.competitors_json || '[]')),
    mentions_octopus: Boolean(row.mentions_octopus),
    coverage_type: row.coverage_type as ArticleRecord['coverage_type'],
    sentiment_score: Number(row.sentiment_score),
    sentiment_label: row.sentiment_label as ArticleRecord['sentiment_label'],
    summary: String(row.summary),
    summary_source: row.summary_source as ArticleRecord['summary_source'],
    source_feed: String(row.source_feed),
    duplicate_count: Number(row.duplicate_count),
    created_at: String(row.created_at),
  };
}

export function queryArticles(filters: {
  region?: string;
  topic?: string;
  competitor?: string;
  coverageType?: string;
  sentiment?: string;
  days?: number;
  search?: string;
  limit?: number;
} = {}): ArticleRecord[] {
  const rows = db
    .prepare('SELECT * FROM articles ORDER BY published_at DESC LIMIT 600')
    .all() as Record<string, unknown>[];

  let items = rows.map(mapArticleRow);

  if (filters.days && filters.days > 0) {
    const cutoff = Date.now() - filters.days * 86400 * 1000;
    items = items.filter((a) => new Date(a.published_at).getTime() >= cutoff);
  }
  if (filters.region && filters.region !== 'All') {
    items = items.filter((a) => {
      if (filters.region === 'Midlands') {
        return (
          a.region === 'East Midlands' ||
          a.region === 'West Midlands' ||
          a.regions.includes('East Midlands') ||
          a.regions.includes('West Midlands')
        );
      }
      return a.region === filters.region || a.regions.includes(filters.region!);
    });
  }
  if (filters.topic && filters.topic !== 'All') {
    items = items.filter((a) => a.topics.includes(filters.topic!));
  }
  if (filters.competitor && filters.competitor !== 'All') {
    if (filters.competitor === 'Octopus Energy') {
      items = items.filter((a) => a.mentions_octopus);
    } else {
      items = items.filter((a) => a.competitors.includes(filters.competitor!));
    }
  }
  if (filters.coverageType && filters.coverageType !== 'All') {
    items = items.filter((a) => a.coverage_type === filters.coverageType);
  }
  if (filters.sentiment && filters.sentiment !== 'All') {
    items = items.filter((a) => a.sentiment_label === filters.sentiment);
  }
  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.publication.toLowerCase().includes(q),
    );
  }

  return filters.limit ? items.slice(0, filters.limit) : items;
}

export function getLatestRefreshRun(): RefreshRunRecord | null {
  const row = db
    .prepare('SELECT * FROM refresh_runs ORDER BY id DESC LIMIT 1')
    .get() as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    started_at: String(row.started_at),
    completed_at: String(row.completed_at),
    status: row.status as RefreshRunRecord['status'],
    articles_fetched: Number(row.articles_fetched),
    articles_added: Number(row.articles_added),
    duplicates_merged: Number(row.duplicates_merged),
    feeds_succeeded: Number(row.feeds_succeeded),
    feeds_failed: Number(row.feeds_failed),
    notes: String(row.notes),
  };
}

export function listGeoRuns(includeIllustrative: boolean): GeoRunRecord[] {
  const sql = includeIllustrative
    ? 'SELECT * FROM geo_runs ORDER BY tested_at DESC, id DESC'
    : "SELECT * FROM geo_runs WHERE data_mode = 'live_api' ORDER BY tested_at DESC, id DESC";
  const rows = db.prepare(sql).all() as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    prompt_id: String(row.prompt_id),
    prompt_text: String(row.prompt_text),
    topic: String(row.topic),
    platform: row.platform as GeoRunRecord['platform'],
    model: String(row.model),
    tested_at: String(row.tested_at),
    data_mode: row.data_mode as GeoRunRecord['data_mode'],
    response_text: String(row.response_text),
    octopus_mentioned: Boolean(row.octopus_mentioned),
    octopus_recommended: Boolean(row.octopus_recommended),
    sentiment_score: Number(row.sentiment_score),
    sentiment_label: row.sentiment_label as GeoRunRecord['sentiment_label'],
    accuracy_notes: String(row.accuracy_notes),
    competitors: JSON.parse(String(row.competitors_json || '[]')),
    citations: JSON.parse(String(row.citations_json || '[]')),
  }));
}

export function listPublicCitationAudits(): PublicCitationAuditRecord[] {
  const rows = db
    .prepare('SELECT * FROM public_citation_audits ORDER BY news_mentions_count DESC, entity_name ASC')
    .all() as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    entity_name: String(row.entity_name),
    wikipedia_title: String(row.wikipedia_title),
    wikipedia_url: String(row.wikipedia_url),
    wikipedia_bytes: Number(row.wikipedia_bytes),
    wikipedia_last_edited: String(row.wikipedia_last_edited),
    wikipedia_sections_count: Number(row.wikipedia_sections_count),
    govuk_results_count: Number(row.govuk_results_count),
    news_mentions_count: Number(row.news_mentions_count),
    source_breakdown: JSON.parse(String(row.source_breakdown_json || '{}')),
    top_external_domains: JSON.parse(String(row.top_external_domains_json || '[]')),
    audited_at: String(row.audited_at),
  }));
}
