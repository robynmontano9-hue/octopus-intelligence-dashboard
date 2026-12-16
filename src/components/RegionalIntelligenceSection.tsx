import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Building2,
  ExternalLink,
  Flame,
  Info,
  Layers,
  MapPin,
  Megaphone,
  Newspaper,
  ShieldAlert,
  Sparkles,
  Wind,
} from 'lucide-react';
import type { RegionItem, RegionsResponse } from '../types';

type MapLayer = 'opportunity' | 'sentiment' | 'volume';

interface Props {
  data: RegionsResponse | null;
  loading: boolean;
  error: string | null;
  onAskAboutRegion: (regionName: string) => void;
}

function getLayerColor(layer: MapLayer, region: RegionItem | undefined): string {
  if (!region) return '#2a1660';
  if (layer === 'sentiment') {
    const s = region.metrics.avgSentiment;
    if (s >= 0.2) return '#00E5C3';
    if (s >= 0.05) return '#38BDF8';
    if (s > -0.12) return '#8B5CF6';
    if (s > -0.28) return '#F472B6';
    return '#FF2A85';
  }
  if (layer === 'volume') {
    const c = region.metrics.totalCoverage;
    if (c >= 12) return '#FF2A85';
    if (c >= 7) return '#C026D3';
    if (c >= 4) return '#8B5CF6';
    if (c >= 1) return '#4C1D95';
    return '#231054';
  }
  // Communications Opportunity score (0–100)
  const o = region.metrics.opportunityScore;
  if (o >= 80) return '#00E5C3';
  if (o >= 68) return '#22D3EE';
  if (o >= 58) return '#8B5CF6';
  return '#4C1D95';
}

export const RegionalIntelligenceSection: React.FC<Props> = ({
  data,
  loading,
  error,
  onAskAboutRegion,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);
  const [geoJsonData, setGeoJsonData] = useState<GeoJSON.FeatureCollection | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [activeLayer, setActiveLayer] = useState<MapLayer>('opportunity');
  const [selectedRegionId, setSelectedRegionId] = useState<string>('north-west');

  const regionsByGeoName = useMemo(() => {
    const m = new Map<string, RegionItem>();
    for (const r of data?.regions || []) {
      m.set(r.geoJsonName, r);
    }
    return m;
  }, [data]);

  const selectedRegion = useMemo(() => {
    if (!data?.regions?.length) return null;
    return data.regions.find((r) => r.id === selectedRegionId) || data.regions[0];
  }, [data, selectedRegionId]);

  // Fetch genuine ONS ITL1 UK GeoJSON boundaries once
  useEffect(() => {
    fetch('/data/uk-regions.geojson')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load UK GeoJSON boundaries');
        return res.json();
      })
      .then((gj: GeoJSON.FeatureCollection) => setGeoJsonData(gj))
      .catch((e) => setGeoError(e instanceof Error ? e.message : 'GeoJSON load failed'));
  }, []);

  // Initialise Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [54.6, -2.9],
      zoom: 5.5,
      minZoom: 5,
      maxZoom: 9,
      zoomSnap: 0.25,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    map.attributionControl.addAttribution('UK Geographic Boundaries: ONS Open Geography Portal (ITL1, WGS84)');

    mapInstanceRef.current = map;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Render / update GeoJSON choropleth layer whenever data, activeLayer, or selection changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !geoJsonData || !data) return;

    if (geoLayerRef.current) {
      geoLayerRef.current.remove();
    }

    const layer = L.geoJSON(geoJsonData, {
      style: (feature) => {
        const geoName = String(feature?.properties?.ITL121NM || '');
        const reg = regionsByGeoName.get(geoName);
        const isSelected = reg?.id === selectedRegionId;
        return {
          fillColor: getLayerColor(activeLayer, reg),
          weight: isSelected ? 2.8 : 1.1,
          opacity: 1,
          color: isSelected ? '#FFFFFF' : 'rgba(247, 245, 255, 0.35)',
          fillOpacity: isSelected ? 0.88 : 0.68,
        };
      },
      onEachFeature: (feature, leafletLayer) => {
        const geoName = String(feature?.properties?.ITL121NM || '');
        const reg = regionsByGeoName.get(geoName);
        if (!reg) return;

        const tooltipHtml = `
          <div style="min-width:170px">
            <div style="font-weight:700;font-size:13px;color:#fff;margin-bottom:4px">${reg.displayName}</div>
            <div style="font-size:11px;color:#B4A9D6">
              Live coverage: <strong style="color:#fff">${reg.metrics.totalCoverage}</strong> · Octopus: <strong style="color:#FF2A85">${reg.metrics.octopusMentions}</strong><br/>
              Sentiment: <strong style="color:#00E5C3">${reg.metrics.sentimentLabel} (${reg.metrics.avgSentiment})</strong><br/>
              PR Opportunity Score: <strong style="color:#00E5C3">${reg.metrics.opportunityScore}/100</strong>
            </div>
          </div>
        `;
        leafletLayer.bindTooltip(tooltipHtml, {
          sticky: true,
          className: 'octo-map-tooltip',
          direction: 'top',
        });

        leafletLayer.on({
          mouseover: (e) => {
            const target = e.target as L.Path;
            target.setStyle({ weight: 2.5, color: '#00E5C3', fillOpacity: 0.9 });
          },
          mouseout: (e) => {
            layer.resetStyle(e.target as L.Path);
          },
          click: () => {
            setSelectedRegionId(reg.id);
          },
        });
      },
    }).addTo(map);

    geoLayerRef.current = layer;
  }, [geoJsonData, data, activeLayer, selectedRegionId, regionsByGeoName]);

  if (error || geoError) {
    return (
      <div className="octo-surface rounded-2xl p-6 text-pink-200 text-sm">
        Failed to load Regional Intelligence map: {error || geoError}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Map Controls & Quick Region Pills */}
      <div className="octo-surface rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <MapPin className="w-5 h-5 text-octo-turquoise" />
            Interactive UK Regional Intelligence Map
          </h2>
          <p className="text-xs text-octo-muted mt-0.5">
            Official ONS ITL1 UK boundaries (all 12 UK regions incl. Scotland, Wales &amp; Northern Ireland). Click any region to inspect live local energy coverage &amp; PR opportunities.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 bg-octo-navy p-1 rounded-xl border border-octo-border self-start">
          <Layers className="w-4 h-4 text-octo-muted ml-2 mr-1" />
          {[
            { id: 'opportunity' as MapLayer, label: 'PR Opportunity' },
            { id: 'sentiment' as MapLayer, label: 'Media Sentiment' },
            { id: 'volume' as MapLayer, label: 'Coverage Volume' },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => setActiveLayer(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeLayer === opt.id
                  ? 'bg-octo-pink text-white shadow'
                  : 'text-octo-muted hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Leaflet Map + Regional Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Map Column */}
        <div className="xl:col-span-6 octo-surface rounded-2xl p-4 space-y-3">
          <div
            ref={mapContainerRef}
            id="uk-regional-leaflet-map"
            className="w-full h-[540px] rounded-xl overflow-hidden border border-octo-border/70 relative z-0"
          />

          {/* Colour Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-octo-muted pt-1">
            {activeLayer === 'opportunity' && (
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-semibold text-white">Opportunity Score:</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#00E5C3] inline-block" /> 80+ High Priority</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#22D3EE] inline-block" /> 68–79 Active</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#8B5CF6] inline-block" /> 58–67 Moderate</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#4C1D95] inline-block" /> &lt;58 Baseline</span>
              </div>
            )}
            {activeLayer === 'sentiment' && (
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-semibold text-white">Media Sentiment:</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#00E5C3] inline-block" /> Positive</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#8B5CF6] inline-block" /> Neutral</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#FF2A85] inline-block" /> Negative / Risk</span>
              </div>
            )}
            {activeLayer === 'volume' && (
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-semibold text-white">Coverage Volume:</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#FF2A85] inline-block" /> 12+ articles</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#8B5CF6] inline-block" /> 4–11</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#4C1D95] inline-block" /> 1–3</span>
                <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#231054] inline-block" /> 0 (Whitespace)</span>
              </div>
            )}
            <span className="font-mono text-[10px]">+ {data?.nationalArticlesCount ?? 0} UK-wide national stories</span>
          </div>

          {/* Quick Region Selector Buttons for easy mobile/keyboard access */}
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-octo-border/50">
            {(data?.regions || []).map((r) => (
              <button
                key={r.id}
                onClick={() => setSelectedRegionId(r.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition border ${
                  r.id === selectedRegionId
                    ? 'bg-octo-turquoise/20 text-octo-turquoise border-octo-turquoise/60'
                    : 'bg-octo-navy/80 text-octo-muted border-octo-border/60 hover:text-white'
                }`}
              >
                {r.displayName} ({r.metrics.totalCoverage})
              </button>
            ))}
          </div>
        </div>

        {/* Selected Region Detailed Inspector */}
        <div className="xl:col-span-6 space-y-4">
          {loading && !selectedRegion ? (
            <div className="octo-surface rounded-2xl p-8 animate-pulse h-96" />
          ) : selectedRegion ? (
            <>
              <div className="octo-surface rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-octo-purple/20 text-purple-200 border border-octo-purple/30">
                        ONS {selectedRegion.itl1Code}
                      </span>
                      <span className="text-[11px] text-octo-muted">{selectedRegion.groupName}</span>
                    </div>
                    <h3 className="text-2xl font-extrabold text-white mt-1">{selectedRegion.displayName}</h3>
                  </div>

                  <button
                    onClick={() => onAskAboutRegion(selectedRegion.displayName)}
                    className="px-3.5 py-2 rounded-xl bg-octo-pink hover:bg-pink-500 text-white text-xs font-semibold transition inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Ask AI Assistant about {selectedRegion.displayName}
                  </button>
                </div>

                {/* Regional Metric Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-octo-navy/90 border border-octo-border/70 p-3">
                    <div className="text-[11px] text-octo-muted">Octopus Mentions</div>
                    <div className="text-xl font-bold font-mono text-octo-pink mt-0.5">
                      {selectedRegion.metrics.octopusMentions}
                    </div>
                  </div>
                  <div className="rounded-xl bg-octo-navy/90 border border-octo-border/70 p-3">
                    <div className="text-[11px] text-octo-muted">Competitor Mentions</div>
                    <div className="text-xl font-bold font-mono text-purple-300 mt-0.5">
                      {selectedRegion.metrics.competitorMentions}
                    </div>
                  </div>
                  <div className="rounded-xl bg-octo-navy/90 border border-octo-border/70 p-3">
                    <div className="text-[11px] text-octo-muted">Media Sentiment</div>
                    <div className="text-sm font-bold font-mono text-octo-turquoise mt-1">
                      {selectedRegion.metrics.sentimentLabel} ({selectedRegion.metrics.avgSentiment})
                    </div>
                  </div>
                  <div className="rounded-xl bg-octo-navy/90 border border-octo-border/70 p-3">
                    <div className="text-[11px] text-octo-muted">PR Opportunity Score</div>
                    <div className="text-xl font-bold font-mono text-octo-turquoise mt-0.5">
                      {selectedRegion.metrics.opportunityScore}/100
                    </div>
                    <div className="text-[10px] text-octo-muted leading-tight mt-1">
                      {selectedRegion.metrics.octopusMentions === 0 && selectedRegion.metrics.totalCoverage > 0
                        ? 'Active local news + 0 Octopus mentions'
                        : 'Local news activity vs. Octopus presence'}
                    </div>
                  </div>
                </div>

                {/* Emerging Concerns & Affordability */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-octo-navy/70 border border-octo-border/60 p-3.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-octo-pink flex items-center gap-1.5 mb-2">
                      <ShieldAlert className="w-3.5 h-3.5" /> Emerging Concerns &amp; Affordability
                    </h4>
                    <ul className="space-y-1.5 text-xs text-octo-text">
                      {selectedRegion.emergingConcerns.map((c, idx) => (
                        <li key={idx} className="leading-snug">• {c}</li>
                      ))}
                      <li className="text-octo-muted pt-1">
                        Live affordability/fuel-poverty mentions: <strong className="text-white">{selectedRegion.metrics.affordabilityMentions}</strong>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl bg-octo-navy/70 border border-octo-border/60 p-3.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-octo-turquoise flex items-center gap-1.5 mb-2">
                      <Wind className="w-3.5 h-3.5" /> Renewables &amp; Local Policies
                    </h4>
                    <ul className="space-y-1.5 text-xs text-octo-text">
                      {selectedRegion.renewableFocus.slice(0, 2).map((rf, idx) => (
                        <li key={idx} className="leading-snug">• {rf}</li>
                      ))}
                      {selectedRegion.publicPolicies.slice(0, 2).map((pol, idx) => (
                        <li key={`p-${idx}`} className="text-octo-muted leading-snug">• Policy: {pol}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Recommended PR Opportunities */}
                <div className="rounded-xl bg-gradient-to-r from-octo-pink/15 via-octo-purple/15 to-octo-turquoise/10 border border-octo-pink/30 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5 mb-2">
                    <Megaphone className="w-3.5 h-3.5 text-octo-pink" /> Recommended Regional PR Opportunities
                  </h4>
                  <ul className="space-y-1.5 text-xs text-octo-text">
                    {selectedRegion.recommendedPR.map((rec, i) => (
                      <li key={i} className="leading-relaxed">• {rec}</li>
                    ))}
                  </ul>
                </div>

                {/* Local Publications & Desks */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-octo-muted flex items-center gap-1.5 mb-2">
                    <Building2 className="w-3.5 h-3.5 text-octo-turquoise" /> Target Local Publications &amp; Public Desks
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedRegion.localPublications.map((pub) => (
                      <a
                        key={pub.name}
                        href={pub.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2.5 rounded-xl bg-octo-navy/80 border border-octo-border/60 hover:border-octo-turquoise/50 transition flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-semibold text-white">{pub.name}</div>
                          <div className="text-[11px] text-octo-muted">{pub.desk} · {pub.type}</div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-octo-muted shrink-0 mt-0.5" />
                      </a>
                    ))}
                  </div>
                </div>

                {/* Recent Regional Energy News */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-octo-muted flex items-center gap-1.5">
                    <Newspaper className="w-3.5 h-3.5 text-octo-pink" /> Recent Live Energy News in {selectedRegion.displayName} (showing {selectedRegion.recentArticles.length} of {selectedRegion.metrics.totalCoverage})
                  </h4>
                  <p className="text-[11px] text-octo-muted mt-0.5 mb-2.5">
                    Tracks all local energy stories (not just Octopus mentions) so your PR team can spot active news cycles to pitch into.
                  </p>
                  {selectedRegion.recentArticles.length === 0 ? (
                    <div className="p-3.5 rounded-xl bg-octo-navy/60 border border-octo-border/50 text-xs text-octo-muted flex items-center gap-2">
                      <Flame className="w-4 h-4 text-octo-turquoise shrink-0" />
                      No geographically specific stories matched {selectedRegion.displayName} in the current RSS window — indicating low regional media saturation and strong proactive pitch potential.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {selectedRegion.recentArticles.map((art) => (
                        <a
                          key={art.id}
                          href={art.canonical_url}
                          target="_blank"
                          rel="noreferrer"
                          className="block p-3 rounded-xl bg-octo-navy/80 border border-octo-border/60 hover:border-octo-pink/50 transition"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            {art.coverage_type === 'direct_octopus' ? (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-octo-pink/20 text-pink-200 border border-octo-pink/40">
                                Mentions Octopus
                              </span>
                            ) : art.coverage_type === 'competitor_focus' ? (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-octo-purple/20 text-purple-200 border border-octo-purple/40">
                                Competitor Story
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-octo-turquoise/15 text-teal-200 border border-octo-turquoise/35">
                                Wider Sector Story
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-semibold text-white leading-snug">{art.title}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-octo-muted">
                            <span className="text-purple-200">{art.publication}</span>
                            <span>•</span>
                            <span className="font-mono">{art.published_at.slice(0, 10)}</span>
                            <span>•</span>
                            <span className={art.sentiment_label === 'Negative' ? 'text-octo-pink' : art.sentiment_label === 'Positive' ? 'text-octo-turquoise' : ''}>
                              {art.sentiment_label}
                            </span>
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {data?.methodology && (
                <div className="p-3 rounded-xl bg-octo-navy/60 border border-octo-border/50 text-[11px] text-octo-muted flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-octo-turquoise shrink-0 mt-0.5" />
                  <span>{data.methodology}</span>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
