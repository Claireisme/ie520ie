"use client";

import {
  type CSSProperties,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import areasCurrent from "@/data/runtime/areas.current.json";
import placesSeed from "@/data/seed/places.seed.json";
import type {
  SafetyAreaApiFeature,
  SafetyAreaApiFeatureCollection,
  SafetyAreaApiProperties
} from "@/lib/areas/repository";
import { dublinDefaultView } from "@/lib/config/map";
import { bboxToParam, type BBox } from "@/lib/geo/bbox";
import { mapProvider } from "@/lib/map/providers";
import { getSafetyLevel } from "@/lib/safety/levels";

type StyleableLayer = import("leaflet").Path & {
  setStyle(style: import("leaflet").PathOptions): void;
  getBounds(): import("leaflet").LatLngBounds;
};

type AddressScoreResponse = {
  matched_query: string;
  matched_address: string;
  geocoding_provider: string;
  geocoding_status: string;
  geocoding_cache_hit: boolean;
  geocoding_confidence: number;
  coordinate_source: string;
  coordinates: {
    lat: number;
    lon: number;
  };
  area_id: string;
};

type SearchSuggestion = {
  query: string;
  label: string;
  hint: string;
};

type LocalPlace = {
  query: string;
  label: string;
};

type Language = "en" | "zh";

type MapLayerResponse = {
  layer_version: string;
  data_hash: string;
  feature_collection: SafetyAreaApiFeatureCollection;
};

type AreaDetailResponse =
  | SafetyAreaApiFeature
  | {
      area: SafetyAreaApiFeature;
    };

const translations = {
  en: {
    languageToggleLabel: "Language switcher",
    intro:
      "Dublin-first web map prototype. The map provider is configurable so later stages can switch to a production tile service or self-hosted tiles without rewriting the map component.",
    currentStageLabel: "Current development stage",
    stage: "Stage 17/17: MVP ready for testing",
    layerVersion: "Layer version",
    projectLinksLabel: "Project test links",
    dataSources: "Data sources",
    disclaimerLink: "Disclaimer",
    privacy: "Privacy",
    searchLabel: "Search area or place",
    searchButton: "Search",
    searchSuggestionsLabel: "Search suggestions",
    localPlace: "Local place",
    searchEmpty: "Please enter an area or place name.",
    searching: "Searching...",
    searchNotCovered:
      "The place was found, but safety scoring is not available for this location yet.",
    searchNotFound: "Could not resolve this place. Try Dublin 2 or Temple Bar first.",
    mapNotReady: "The map is still loading. Please try again shortly.",
    searchLocated: "Located",
    cacheHit: "cache hit",
    freshLookup: "new lookup",
    confidence: "confidence",
    mapLabel: "Dublin safety map",
    selectAreaTitle: "Select an area",
    selectAreaDescription:
      "Click a colored area on the map to view its safety score, level, and data status.",
    scoreLabel: "Safety score",
    level: "Level",
    confidenceLabel: "Confidence",
    updatedAt: "Updated",
    sources: "Sources",
    fullSources: "View full data sources",
    lowConfidence:
      "This area currently has a low sample size. The score is for prototype display only.",
    disclaimer:
      "Information is for reference only and cannot replace official safety advice, emergency reporting, or professional judgement.",
    feedbackTitle: "Submit anonymous feedback",
    feedbackRating: "Safety rating",
    feedbackComment: "Notes",
    feedbackPlaceholder:
      "Optional. Briefly describe your experience. Do not include private information or unverified allegations.",
    feedbackSubmit: "Submit feedback",
    feedbackSubmitting: "Submitting...",
    feedbackFailed: "Submission failed. Please try again later.",
    feedbackReceived:
      "Feedback received. It will not affect map colors until reviewed and aggregated.",
    coverageStatus: "Coverage status",
    gdaReview: "GDA review",
    gdaPrototype: "GDA prototype",
    gdaBlockedDescription:
      "This GDA area has a display boundary, but candidate scoring is still blocked by data admission checks. The color only shows coverage context.",
    gdaReadyDescription:
      "This GDA area is published as a non-production candidate layer for manual review and product testing.",
    layer: "Layer",
    publicationStatus: "Publication",
    productionStatus: "Production",
    admission: "Admission",
    pending: "Pending",
    officialAlert: "Official aggregate risk alert",
    high: "High",
    watch: "Watch",
    threshold: "Threshold",
    period: "Period",
    sourceGeography: "Source geography",
    divisionIncidents: "Division incidents",
    estimatedAreaIncidents: "Estimated area incidents",
    candidateRate: "Candidate rate per 1,000",
    sourceCoverage: "Source coverage",
    unknown: "Unknown",
    share: "share",
    estimated: "Estimated",
    per1000: "per 1,000",
    scoreExplanation: "Score explanation",
    scoreExplanationHelp:
      "The current score starts from the baseline score, then may include reviewed user feedback and candidate official crime-rate calibration. Candidate crime rates only affect the score with a small weight after geography mapping, population denominator, and scoring admission checks pass. If blocked, the reason is shown but the main score is not changed. This is still a non-production prototype score.",
    scoreExplanationAria: "View score explanation method",
    production: "Production",
    nonProduction: "Non-production",
    currentScore: "Current",
    totalChange: "Total change",
    candidateCrimeRate: "Candidate crime rate",
    used: "Used",
    notUsed: "Not used",
    scoringStatus: "Scoring status",
    v1Review: "v1 review",
    calibrated: "Calibrated",
    notUsingCandidateRate: "Candidate rate not used",
    scoringPending: "Candidate scoring admission status has not been generated.",
    beforeCalibration: "Before",
    afterCalibration: "After",
    candidateWeight: "Candidate weight",
    maxShift: "Max shift",
    points: "pts",
    scoreVersion: "Score version",
    v1Status: "v1 status",
    noCalculation: "Not calculated",
    candidateData: "Candidate data",
    reviewNeeded: "Needs review",
    boundaryUnderReview: "Boundary under review",
    candidateDataAvailable: "Candidate data available",
    candidateDataNotScored:
      "Candidate data is available below, but it is not used in the main score because the display boundary still needs review.",
    population: "Population",
    districtCoverage: "District coverage",
    officialAggregateRecords: "Official aggregate records",
    confirmNeeded: "To confirm",
    riskAlertTitle: "risk alert",
    sourceIncidents: "division incidents",
    incidentUnit: "incidents"
  },
  zh: {
    languageToggleLabel: "语言切换",
    intro:
      "Dublin-first web map prototype. The map provider is configurable so later stages can switch to a production tile service or self-hosted tiles without rewriting the map component.",
    currentStageLabel: "当前开发阶段",
    stage: "Stage 17/17: MVP ready for testing",
    layerVersion: "图层版本",
    projectLinksLabel: "项目测试链接",
    dataSources: "数据来源",
    disclaimerLink: "免责声明",
    privacy: "隐私",
    searchLabel: "搜索区域或地名",
    searchButton: "搜索",
    searchSuggestionsLabel: "搜索建议",
    localPlace: "本地地名",
    searchEmpty: "请输入区域名或地名。",
    searching: "搜索中...",
    searchNotCovered: "地址已解析，但该位置暂未覆盖安全评分。",
    searchNotFound: "暂时无法解析该地址。可先试试 Dublin 2 或 Temple Bar。",
    mapNotReady: "地图尚未加载完成，请稍后再试。",
    searchLocated: "已定位到",
    cacheHit: "缓存命中",
    freshLookup: "新解析",
    confidence: "置信度",
    mapLabel: "Dublin 安全地图",
    selectAreaTitle: "选择一个区域",
    selectAreaDescription: "点击地图上的彩色区域，查看该区域的安全分数、等级和数据状态。",
    scoreLabel: "安全评分",
    level: "等级",
    confidenceLabel: "置信度",
    updatedAt: "更新时间",
    sources: "数据来源",
    fullSources: "查看完整数据来源",
    lowConfidence: "该区域目前样本量较低，分数仅用于原型展示。",
    disclaimer: "信息仅供参考，不能替代官方安全建议、报警或专业判断。",
    feedbackTitle: "提交匿名反馈",
    feedbackRating: "安全评分",
    feedbackComment: "备注",
    feedbackPlaceholder:
      "可选，简短描述你的体验。不要填写个人隐私或未经证实的指控。",
    feedbackSubmit: "提交反馈",
    feedbackSubmitting: "提交中...",
    feedbackFailed: "提交失败，请稍后再试。",
    feedbackReceived: "已收到反馈。审核和统计前不会影响地图颜色。",
    coverageStatus: "覆盖状态",
    gdaReview: "GDA 待审",
    gdaPrototype: "GDA 原型",
    gdaBlockedDescription:
      "该 GDA 区域已有展示边界，但候选评分仍被数据准入阻塞；颜色仅表示覆盖上下文。",
    gdaReadyDescription:
      "该 GDA 区域已发布为非生产候选层，可用于人工复核和产品测试。",
    layer: "图层",
    publicationStatus: "发布状态",
    productionStatus: "生产状态",
    admission: "准入",
    pending: "待确认",
    officialAlert: "官方汇总风险提示",
    high: "High",
    watch: "Watch",
    threshold: "阈值",
    period: "统计周期",
    sourceGeography: "来源地理",
    divisionIncidents: "Division 事件数",
    estimatedAreaIncidents: "区域估算事件",
    candidateRate: "候选每千人率",
    sourceCoverage: "来源覆盖",
    unknown: "未知",
    share: "占",
    estimated: "区域估算",
    per1000: "千人",
    scoreExplanation: "分数解释",
    scoreExplanationHelp:
      "当前分数由 baseline 基础分开始，叠加已审核用户反馈和候选官方犯罪率校准。候选犯罪率只有通过地理映射、人口基数和评分准入检查后，才会以小权重影响分数；未通过时只展示原因，不改变主评分。当前阶段仍是非生产级原型评分。",
    scoreExplanationAria: "查看分数解释方式",
    production: "正式",
    nonProduction: "非生产",
    currentScore: "当前分",
    totalChange: "总变化",
    candidateCrimeRate: "候选犯罪率",
    used: "已使用",
    notUsed: "未使用",
    scoringStatus: "评分状态",
    v1Review: "v1 待复核",
    calibrated: "已校准",
    notUsingCandidateRate: "未使用候选率",
    scoringPending: "候选评分准入状态待生成。",
    beforeCalibration: "校准前",
    afterCalibration: "校准后",
    candidateWeight: "候选权重",
    maxShift: "最大影响",
    points: "分",
    scoreVersion: "分数版本",
    v1Status: "v1 状态",
    noCalculation: "暂不计算",
    candidateData: "候选数据",
    reviewNeeded: "待审查",
    boundaryUnderReview: "边界待复核",
    candidateDataAvailable: "候选数据可查看",
    candidateDataNotScored:
      "下方已有候选数据，但由于展示边界仍需复核，暂不纳入主评分。",
    population: "人口基数",
    districtCoverage: "分区覆盖",
    officialAggregateRecords: "官方聚合记录",
    confirmNeeded: "待确认",
    riskAlertTitle: "风险提示",
    sourceIncidents: "division incidents",
    incidentUnit: "件"
  }
} satisfies Record<Language, Record<string, string>>;

export function SafetyMap() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const geoJsonLayerRef = useRef<import("leaflet").GeoJSON | null>(null);
  const alertLayerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const selectedLayerRef = useRef<StyleableLayer | null>(null);
  const layerByAreaIdRef = useRef<Map<string, StyleableLayer>>(new Map());
  const areaByIdRef = useRef<Map<string, SafetyAreaApiProperties>>(new Map());
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedArea, setSelectedArea] =
    useState<SafetyAreaApiProperties | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchStatus, setSearchStatus] = useState<string | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const t = translations[language];
  const [layerVersion, setLayerVersion] = useState<string | null>(null);
  const searchSuggestions = useMemo(
    () => buildSearchSuggestions(searchQuery, language),
    [searchQuery, language]
  );
  const showSearchSuggestions = searchFocused && searchSuggestions.length > 0;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    let cancelled = false;

    async function initializeMap() {
      const L = await import("leaflet");

      if (!containerRef.current || cancelled) {
        return;
      }

      const map = L.map(containerRef.current, {
        center: dublinDefaultView.center,
        zoom: dublinDefaultView.zoom,
        minZoom: dublinDefaultView.minZoom,
        maxZoom: dublinDefaultView.maxZoom,
        zoomControl: true
      });

      L.tileLayer(mapProvider.tileUrl, {
        attribution: mapProvider.attribution,
        maxZoom: dublinDefaultView.maxZoom
      }).addTo(map);

      async function loadVisibleAreas() {
        const bounds = map.getBounds();
        const bbox: BBox = {
          minLon: bounds.getWest(),
          minLat: bounds.getSouth(),
          maxLon: bounds.getEast(),
          maxLat: bounds.getNorth()
        };
        const response = await fetch(
          `/api/v1/map-layer?bbox=${bboxToParam(bbox)}&zoom=${map.getZoom()}`
        );
        const layer = (await response.json()) as MapLayerResponse;
        const areas = layer.feature_collection;

        geoJsonLayerRef.current?.remove();
        alertLayerRef.current?.remove();
        layerByAreaIdRef.current.clear();
        areaByIdRef.current = new Map(
          areas.features.map((feature) => [
            feature.properties.id,
            feature.properties
          ])
        );

        const safetyLayer = L.geoJSON(areas, {
          style: (feature) => {
            const isSecondaryArea =
              feature?.properties.type === "eircode_routing_key" ||
              feature?.properties.type === "local_area";
            const isGdaArea =
              feature?.properties.coverage_scope === "greater_dublin_area";
            const isBlockedGda =
              isGdaArea && feature?.properties.score_prep_status === "blocked";

            return {
              color: isBlockedGda ? "#4B5563" : "#24352c",
              fillColor: feature?.properties.color ?? "#9CA3AF",
              fillOpacity: isBlockedGda ? 0.24 : isSecondaryArea || isGdaArea ? 0.42 : 0.52,
              opacity: isBlockedGda ? 0.55 : isSecondaryArea || isGdaArea ? 0.6 : 0.75,
              dashArray: isBlockedGda ? "4 4" : undefined,
              weight: isSecondaryArea || isGdaArea ? 1.25 : 1.5
            };
          },
          onEachFeature: (feature, layerItem) => {
            const pathLayer = layerItem as StyleableLayer;
            const properties = feature.properties;

            layerItem.bindTooltip(
              `${properties.name}: ${
                properties.score_prep_status === "blocked"
                  ? `${t.boundaryUnderReview}${
                      properties.candidate_crime_signal ? ` · ${t.candidateDataAvailable}` : ""
                    }`
                  : `${properties.score} (${properties.level})`
              }`,
              {
                sticky: true
              }
            );

            layerItem.on({
              mouseover: () => {
                pathLayer.setStyle({
                  fillOpacity: 0.68,
                  weight: 2.5
                });
              },
              mouseout: () => {
                if (selectedLayerRef.current !== pathLayer) {
                  safetyLayer.resetStyle(pathLayer);
                }
              },
              click: () => {
                if (selectedLayerRef.current) {
                  safetyLayer.resetStyle(selectedLayerRef.current);
                }

                pathLayer.setStyle({
                  color: "#101812",
                  fillOpacity: 0.74,
                  weight: 3
                });
                selectedLayerRef.current = pathLayer;
                setSelectedArea(properties);
              }
            });

            layerByAreaIdRef.current.set(properties.id, pathLayer);
          }
        }).addTo(map);

        geoJsonLayerRef.current = safetyLayer;

        const alertLayer = L.layerGroup();
        areas.features
          .filter((feature) => feature.properties.official_alert)
          .forEach((feature) => {
            const center = L.geoJSON(feature).getBounds().getCenter();
            const alert = feature.properties.official_alert;
            const marker = L.marker(center, {
              icon: L.divIcon({
                className: `official-alert-marker official-alert-${alert?.severity}`,
                html: "🚨",
                iconSize: [34, 34],
                iconAnchor: [17, 17]
              }),
              title: alert?.title
            });

            marker.bindPopup(renderAlertPopup(feature.properties, language), {
              maxWidth: 280
            });
            marker.on("click", () => {
              setSelectedArea(feature.properties);
            });
            alertLayer.addLayer(marker);
          });
        alertLayer.addTo(map);
        alertLayerRef.current = alertLayer;
        setLayerVersion(layer.layer_version);
      }

      function scheduleVisibleAreaLoad() {
        if (loadTimerRef.current) {
          clearTimeout(loadTimerRef.current);
        }

        loadTimerRef.current = setTimeout(() => {
          void loadVisibleAreas();
        }, 250);
      }

      await loadVisibleAreas();
      map.on("moveend zoomend", scheduleVisibleAreaLoad);

      mapRef.current = map;
    }

    void initializeMap();

    return () => {
      cancelled = true;
      if (loadTimerRef.current) {
        clearTimeout(loadTimerRef.current);
      }
      mapRef.current?.remove();
      mapRef.current = null;
      geoJsonLayerRef.current = null;
      alertLayerRef.current = null;
      layerByAreaIdRef.current.clear();
      areaByIdRef.current.clear();
    };
  }, [language]);

  async function runSearch(rawQuery: string) {
    const query = rawQuery.trim();

    if (!query) {
      setSearchStatus(t.searchEmpty);
      return;
    }

    setSearchQuery(query);
    setSearchFocused(false);
    setSearchStatus(t.searching);

    const response = await fetch(
      `/api/v1/safety-score/address?query=${encodeURIComponent(query)}`
    );

    if (!response.ok) {
      const result = (await response.json()) as {
        error?: {
          code?: string;
        };
      };
      setSearchStatus(
        result.error?.code === "AREA_NOT_COVERED"
          ? t.searchNotCovered
          : t.searchNotFound
      );
      return;
    }

    const result = (await response.json()) as AddressScoreResponse;
    const layer = layerByAreaIdRef.current.get(result.area_id);
    const area = areaByIdRef.current.get(result.area_id);
    const map = mapRef.current;

    if (!map) {
      setSearchStatus(t.mapNotReady);
      return;
    }

    if (!layer || !area) {
      const areaResponse = await fetch(`/api/v1/areas/${result.area_id}`);

      if (areaResponse.ok) {
        const areaPayload = (await areaResponse.json()) as AreaDetailResponse;
        const areaFeature = "area" in areaPayload ? areaPayload.area : areaPayload;
        setSelectedArea(areaFeature.properties);
      }

      map.setView([result.coordinates.lat, result.coordinates.lon], 13);
      setSearchStatus(buildSearchStatus(result, language));
      return;
    }

    if (selectedLayerRef.current) {
      selectedLayerRef.current.setStyle({
        fillOpacity: 0.52,
        weight: 1.5,
        color: "#24352c"
      });
    }

    layer.setStyle({
      color: "#101812",
      fillOpacity: 0.74,
      weight: 3
    });
    selectedLayerRef.current = layer;
    setSelectedArea(area);
    map.fitBounds(layer.getBounds(), { maxZoom: 14, padding: [24, 24] });
    setSearchStatus(buildSearchStatus(result, language));
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runSearch(searchQuery);
  }

  return (
    <div className="safety-map">
      <div className="language-toggle" aria-label={t.languageToggleLabel}>
        <button
          aria-pressed={language === "en"}
          onClick={() => setLanguage("en")}
          type="button"
        >
          EN
        </button>
        <span>/</span>
        <button
          aria-pressed={language === "zh"}
          onClick={() => setLanguage("zh")}
          type="button"
        >
          中文
        </button>
      </div>
      <aside className="map-panel">
        <h1>Ireland Safety Index Navigator</h1>
        <p>{t.intro}</p>
        <div className="status-row" aria-label={t.currentStageLabel}>
          <span className="status-dot" aria-hidden="true" />
          <span>{t.stage}</span>
        </div>
        {layerVersion ? (
          <p className="layer-version">
            {t.layerVersion} {layerVersion}
          </p>
        ) : null}
        <nav className="quick-links" aria-label={t.projectLinksLabel}>
          <a href="/api-docs">API</a>
          <a href="/data-sources">{t.dataSources}</a>
          <a href="/disclaimer">{t.disclaimerLink}</a>
          <a href="/privacy">{t.privacy}</a>
        </nav>
        <form className="search-form" onSubmit={handleSearch}>
          <label htmlFor="area-search">{t.searchLabel}</label>
          <div className="search-row">
            <input
              id="area-search"
              value={searchQuery}
              onBlur={() => {
                window.setTimeout(() => setSearchFocused(false), 120);
              }}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setSearchFocused(true);
              }}
              onFocus={() => setSearchFocused(true)}
              placeholder="Dublin 2 / Temple Bar / Swords"
              type="search"
              autoComplete="off"
            />
            <button type="submit">{t.searchButton}</button>
          </div>
          {showSearchSuggestions ? (
            <div className="search-suggestions" role="listbox" aria-label={t.searchSuggestionsLabel}>
              {searchSuggestions.map((suggestion) => (
                <button
                  key={`${suggestion.query}-${suggestion.label}`}
                  type="button"
                  className="search-suggestion"
                  onClick={() => void runSearch(suggestion.query)}
                >
                  <span>{suggestion.label}</span>
                  <small>{suggestion.hint}</small>
                </button>
              ))}
            </div>
          ) : null}
          {searchStatus ? <p className="search-status">{searchStatus}</p> : null}
        </form>
      </aside>
      <AreaDetail area={selectedArea} language={language} />
      <div ref={containerRef} className="map-canvas" aria-label={t.mapLabel} />
    </div>
  );
}

function buildSearchSuggestions(query: string, language: Language): SearchSuggestion[] {
  const t = translations[language];
  const normalizedQuery = normalizeSearchText(query);
  const areas = areasCurrent.features.map((feature) => {
    const properties = feature.properties as SafetyAreaApiProperties;
    const scope =
      properties.coverage_scope === "greater_dublin_area"
        ? "GDA prototype"
        : properties.type === "eircode_routing_key"
          ? "Eircode routing key"
          : "Dublin area";

    return {
      query: properties.name,
      label: properties.name,
      hint: scope
    };
  });
  const places = (placesSeed as LocalPlace[]).map((place) => ({
    query: place.query,
    label: place.label,
    hint: t.localPlace
  }));
  const allSuggestions = uniqueSuggestions([...areas, ...places]);

  if (!normalizedQuery) {
    return [
      "Dublin 2",
      "Temple Bar",
      "Swords",
      "Blackrock",
      "Tallaght",
      "Navan"
    ]
      .map((label) =>
        allSuggestions.find(
          (suggestion) =>
            normalizeSearchText(suggestion.label) === normalizeSearchText(label) ||
            normalizeSearchText(suggestion.label).includes(normalizeSearchText(label))
        )
      )
      .filter((suggestion): suggestion is SearchSuggestion => Boolean(suggestion))
      .slice(0, 6);
  }

  return allSuggestions
    .map((suggestion) => ({
      suggestion,
      score: getSuggestionScore(suggestion, normalizedQuery)
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.suggestion.label.localeCompare(b.suggestion.label))
    .map((entry) => entry.suggestion)
    .slice(0, 6);
}

function uniqueSuggestions(suggestions: SearchSuggestion[]) {
  const seen = new Set<string>();
  const result: SearchSuggestion[] = [];

  for (const suggestion of suggestions) {
    const key = normalizeSearchText(suggestion.label);

    if (!seen.has(key)) {
      seen.add(key);
      result.push(suggestion);
    }
  }

  return result;
}

function getSuggestionScore(suggestion: SearchSuggestion, normalizedQuery: string) {
  const label = normalizeSearchText(suggestion.label);
  const suggestionQuery = normalizeSearchText(suggestion.query);

  if (label === normalizedQuery || suggestionQuery === normalizedQuery) {
    return 100;
  }

  if (label.startsWith(normalizedQuery) || suggestionQuery.startsWith(normalizedQuery)) {
    return 80;
  }

  if (label.includes(normalizedQuery) || suggestionQuery.includes(normalizedQuery)) {
    return 60;
  }

  const queryParts = normalizedQuery.split(" ");

  if (queryParts.every((part) => label.includes(part) || suggestionQuery.includes(part))) {
    return 40;
  }

  return 0;
}

function normalizeSearchText(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[,&/()-]/g, " ")
    .replace(/\s+/g, " ");
}

function renderAlertPopup(area: SafetyAreaApiProperties, language: Language) {
  const alert = area.official_alert;
  const t = translations[language];

  if (!alert) {
    return "";
  }

  const records = alert.records
    .slice(0, 3)
    .map(
      (record) =>
        `<li><strong>${record.rank ? `${record.rank}. ` : ""}${escapeHtml(record.offence_label)}</strong><br/><span>${record.source_incident_count.toLocaleString(
          "en-IE"
        )} ${escapeHtml(t.sourceIncidents)}${typeof record.source_share_percent === "number" ? ` · ${record.source_share_percent}%` : ""}</span></li>`
    )
    .join("");
  const reasons = alert.trigger_reasons
    .map((reason) => `<li>${escapeHtml(reason.label)} / ${escapeHtml(t.threshold)} ${reason.threshold}</li>`)
    .join("");

  return `
    <section class="official-alert-popup">
      <h3>${escapeHtml(area.name)} ${escapeHtml(t.riskAlertTitle)}</h3>
      <p>${escapeHtml(alert.summary)}</p>
      <p><strong>${escapeHtml(t.period)}</strong> ${escapeHtml(alert.source_period_label)}</p>
      <p><strong>${escapeHtml(t.sourceGeography)}</strong> ${escapeHtml(alert.source_geography)}</p>
      <ul class="official-alert-popup-reasons">${reasons}</ul>
      <ul>${records}</ul>
      <p class="official-alert-popup-caveat">${escapeHtml(alert.caveat)}</p>
    </section>
  `;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function buildSearchStatus(result: AddressScoreResponse, language: Language) {
  const t = translations[language];
  const cacheLabel = result.geocoding_cache_hit ? t.cacheHit : t.freshLookup;
  const confidence = Math.round(result.geocoding_confidence * 100);

  return `${t.searchLocated} ${result.matched_address}, ${result.geocoding_provider}, ${cacheLabel}, ${t.confidence} ${confidence}%`;
}

function AreaDetail({
  area,
  language
}: {
  area: SafetyAreaApiProperties | null;
  language: Language;
}) {
  const t = translations[language];
  const [rating, setRating] = useState(50);
  const [comment, setComment] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState<string | null>(null);

  if (!area) {
    return (
      <aside className="detail-panel detail-panel-empty">
        <h2>{t.selectAreaTitle}</h2>
        <p>{t.selectAreaDescription}</p>
      </aside>
    );
  }

  const confidencePercent = Math.round(area.confidence * 100);
  const ratingLevel = getSafetyLevel(rating);
  const ratingSliderStyle = {
    "--rating-color": ratingLevel.color,
    "--rating-percent": `${rating}%`
  } as CSSProperties & {
    "--rating-color": string;
    "--rating-percent": string;
  };

  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedbackStatus(t.feedbackSubmitting);

    const response = await fetch("/api/v1/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        area_id: area?.id,
        rating,
        comment,
        tags: []
      })
    });

    if (!response.ok) {
      const result = (await response.json()) as {
        error?: { message?: string };
      };
      setFeedbackStatus(result.error?.message ?? t.feedbackFailed);
      return;
    }

    setComment("");
    setFeedbackStatus(t.feedbackReceived);
  }

  return (
    <aside className="detail-panel">
      <div className="detail-header">
        <div>
          <p className="detail-kicker">{area.type.replace(/_/g, " ")}</p>
          <h2>{area.name}</h2>
        </div>
        <div
          className="score-badge"
          style={{ backgroundColor: area.color }}
          aria-label={`${t.scoreLabel} ${area.score}`}
        >
          {area.score}
        </div>
      </div>

      <dl className="detail-list">
        <div>
          <dt>{t.level}</dt>
          <dd>{area.level}</dd>
        </div>
        <div>
          <dt>{t.confidenceLabel}</dt>
          <dd>{confidencePercent}%</dd>
        </div>
        <div>
          <dt>{t.updatedAt}</dt>
          <dd>{area.updated_at}</dd>
        </div>
        <div>
          <dt>{t.sources}</dt>
          <dd>
            <InlineInfo
              buttonLabel={truncateText(area.sources.join(", "), 12)}
              panelText={area.sources.join(", ")}
              ariaLabel={t.fullSources}
              variant="text"
            />
          </dd>
        </div>
      </dl>

      <CoverageStatusPanel area={area} language={language} />
      <OfficialAlertPanel area={area} language={language} />
      <CandidateCrimeSignalPanel area={area} language={language} />
      <ScoreExplanationPanel area={area} language={language} />
      <ScoringReadinessPanel area={area} language={language} />

      {area.confidence < 0.5 ? (
        <p className="confidence-note">{t.lowConfidence}</p>
      ) : null}

      <p className="disclaimer">{t.disclaimer}</p>

      <form className="feedback-form" onSubmit={submitFeedback}>
        <h3>{t.feedbackTitle}</h3>
        <label
          className="rating-label"
          htmlFor="feedback-rating"
          style={ratingSliderStyle}
        >
          {t.feedbackRating} <span>{rating}</span>
        </label>
        <input
          aria-valuetext={`${rating} ${ratingLevel.level}`}
          className="rating-slider"
          id="feedback-rating"
          max="100"
          min="0"
          onChange={(event) => setRating(Number(event.target.value))}
          type="range"
          value={rating}
        />
        <label htmlFor="feedback-comment">{t.feedbackComment}</label>
        <textarea
          id="feedback-comment"
          maxLength={500}
          onChange={(event) => setComment(event.target.value)}
          placeholder={t.feedbackPlaceholder}
          rows={3}
          value={comment}
        />
        <button type="submit">{t.feedbackSubmit}</button>
        {feedbackStatus ? (
          <p className="feedback-status">{feedbackStatus}</p>
        ) : null}
      </form>
    </aside>
  );
}

function CoverageStatusPanel({
  area,
  language
}: {
  area: SafetyAreaApiProperties;
  language: Language;
}) {
  const t = translations[language];

  if (area.coverage_scope !== "greater_dublin_area") {
    return null;
  }

  const blocked = area.score_prep_status === "blocked";

  return (
    <section className={`coverage-status ${blocked ? "coverage-status-blocked" : ""}`}>
      <header>
        <p>{t.coverageStatus}</p>
        <span>{blocked ? t.gdaReview : t.gdaPrototype}</span>
      </header>
      <p>
        {blocked
          ? t.gdaBlockedDescription
          : t.gdaReadyDescription}
      </p>
      {blocked && area.candidate_crime_signal ? (
        <div className="coverage-candidate-note">
          <p>{t.candidateDataNotScored}</p>
          <dl>
            <div>
              <dt>{t.candidateRate}</dt>
              <dd>
                {formatRate(
                  area.candidate_crime_signal.crime_rate_per_1000_residents,
                  language
                )}{" "}
                / {t.per1000}
              </dd>
            </div>
            <div>
              <dt>{t.population}</dt>
              <dd>
                {formatInteger(
                  area.candidate_crime_signal.denominator_population,
                  language
                )}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
      <dl>
        <div>
          <dt>{t.layer}</dt>
          <dd>Greater Dublin Area</dd>
        </div>
        <div>
          <dt>{t.publicationStatus}</dt>
          <dd>{area.publication_status ?? "prototype"}</dd>
        </div>
        <div>
          <dt>{t.productionStatus}</dt>
          <dd>{area.score_production_status ?? "not_production"}</dd>
        </div>
        <div>
          <dt>{t.admission}</dt>
          <dd>{area.score_prep_status ?? t.pending}</dd>
        </div>
      </dl>
    </section>
  );
}

function OfficialAlertPanel({
  area,
  language
}: {
  area: SafetyAreaApiProperties;
  language: Language;
}) {
  const t = translations[language];
  const alert = area.official_alert;

  if (!alert) {
    return null;
  }

  return (
    <section className={`official-alert-card official-alert-card-${alert.severity}`}>
      <header>
        <p>{t.officialAlert}</p>
        <span>🚨 {alert.severity === "high" ? t.high : t.watch}</span>
      </header>
      <p>
        {language === "en"
          ? "Official aggregate Garda Division data met the current alert threshold. Review the grouped offence records below."
          : alert.summary}
      </p>
      <ul className="official-alert-reasons">
        {alert.trigger_reasons.map((reason) => (
          <li key={reason.code}>
            <span>{reason.label}</span>
            <small>
              {t.threshold} {reason.threshold}
            </small>
          </li>
        ))}
      </ul>
      <dl>
        <div>
          <dt>{t.period}</dt>
          <dd>{alert.source_period_label}</dd>
        </div>
        <div>
          <dt>{t.sourceGeography}</dt>
          <dd>{alert.source_geography}</dd>
        </div>
        <div>
          <dt>{t.divisionIncidents}</dt>
          <dd>
            {alert.metrics?.division_raw_incident_count.toLocaleString("en-IE") ??
              t.unknown}
          </dd>
        </div>
        <div>
          <dt>{t.estimatedAreaIncidents}</dt>
          <dd>
            {formatInteger(alert.metrics?.apportioned_incident_count, language)}
          </dd>
        </div>
        <div>
          <dt>{t.candidateRate}</dt>
          <dd>
            {formatRate(alert.metrics?.candidate_rate_per_1000_residents, language)}
          </dd>
        </div>
        <div>
          <dt>{t.sourceCoverage}</dt>
          <dd>{formatPercent(alert.metrics?.source_overlap_percent, language)}</dd>
        </div>
      </dl>
      <ul>
        {alert.records.slice(0, 3).map((record) => (
          <li key={record.offence_code}>
            <strong>
              {record.rank ? `${record.rank}. ` : ""}
              {record.offence_label}
            </strong>
            <span>
              Division {record.source_incident_count.toLocaleString("en-IE")} {t.incidentUnit}
              {typeof record.source_share_percent === "number"
                ? ` · ${t.share} ${record.source_share_percent}%`
                : ""}
            </span>
            {record.apportioned_incident_count !== null ? (
              <span>
                {t.estimated} {record.apportioned_incident_count.toLocaleString("en-IE")} {t.incidentUnit}
                {typeof record.apportioned_rate_per_1000_residents === "number"
                  ? ` · ${record.apportioned_rate_per_1000_residents}/${t.per1000}`
                  : ""}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="official-alert-caveats">
        {(language === "en"
          ? [
              "This alert is based on CSO CJQ06 Garda Division aggregate data and prototype area mapping.",
              "It does not represent a specific street-level or real-time incident."
            ]
          : alert.caveats
        ).map((caveat) => (
          <p key={caveat}>{caveat}</p>
        ))}
      </div>
    </section>
  );
}

function ScoreExplanationPanel({
  area,
  language
}: {
  area: SafetyAreaApiProperties;
  language: Language;
}) {
  const t = translations[language];
  const explanation = area.score_explanation;

  if (!explanation) {
    return null;
  }

  return (
    <section className="score-explanation" aria-label={t.scoreExplanation}>
      <header>
        <p>
          {t.scoreExplanation}
          <InlineInfo
            buttonLabel="?"
            panelText={t.scoreExplanationHelp}
            ariaLabel={t.scoreExplanationAria}
            variant="icon"
          />
        </p>
        <span>{explanation.production_ready ? t.production : t.nonProduction}</span>
      </header>
      <p>
        {language === "en"
          ? buildEnglishScoreExplanation(explanation)
          : explanation.summary_label}
      </p>
      <dl>
        <div>
          <dt>Baseline</dt>
          <dd>{explanation.baseline_score}</dd>
        </div>
        <div>
          <dt>{t.currentScore}</dt>
          <dd>{explanation.current_score}</dd>
        </div>
        <div>
          <dt>{t.totalChange}</dt>
          <dd>{formatSigned(explanation.total_delta_from_baseline)}</dd>
        </div>
        <div>
          <dt>{t.candidateCrimeRate}</dt>
          <dd>{explanation.used_candidate_crime_rate ? t.used : t.notUsed}</dd>
        </div>
      </dl>
    </section>
  );
}

function InlineInfo({
  buttonLabel,
  panelText,
  ariaLabel,
  variant
}: {
  buttonLabel: string;
  panelText: string;
  ariaLabel: string;
  variant: "text" | "icon";
}) {
  return (
    <span className={`inline-info inline-info-${variant}`}>
      <button
        aria-label={ariaLabel}
        className="inline-info-button"
        title={panelText}
        type="button"
      >
        {buttonLabel}
      </button>
      <span className="inline-info-panel" role="tooltip">
        {panelText}
      </span>
    </span>
  );
}

function truncateText(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}

function ScoringReadinessPanel({
  area,
  language
}: {
  area: SafetyAreaApiProperties;
  language: Language;
}) {
  const t = translations[language];

  if (!area.scoring_readiness_status && !area.candidate_score_calibration_applied) {
    return null;
  }

  return (
    <section
      className={`scoring-readiness ${
        area.candidate_score_calibration_applied
          ? "scoring-readiness-active"
          : "scoring-readiness-blocked"
      }`}
      aria-label={t.scoringStatus}
    >
      <header>
        <p>{t.scoringStatus}</p>
        <span>
          {area.eligible_for_v1_review
            ? t.v1Review
            : area.candidate_score_calibration_applied
              ? t.calibrated
              : t.notUsingCandidateRate}
        </span>
      </header>
      <p>
        {language === "en"
          ? buildEnglishScoringReadiness(area)
          : area.scoring_readiness_label ?? t.scoringPending}
      </p>
      {area.v1_readiness_label ? (
        <p className="v1-readiness-label">{area.v1_readiness_label}</p>
      ) : null}
      {area.candidate_score_calibration ? (
        <dl>
          <div>
            <dt>{t.beforeCalibration}</dt>
            <dd>{area.candidate_score_calibration.previous_score}</dd>
          </div>
          <div>
            <dt>{t.afterCalibration}</dt>
            <dd>{area.candidate_score_calibration.calibrated_score}</dd>
          </div>
          <div>
            <dt>{t.candidateWeight}</dt>
            <dd>{Math.round(area.candidate_score_calibration.candidate_weight * 100)}%</dd>
          </div>
          <div>
            <dt>{t.maxShift}</dt>
            <dd>
              {area.candidate_score_calibration.max_shift} {t.points}
            </dd>
          </div>
          <div>
            <dt>{t.scoreVersion}</dt>
            <dd>{area.score_version ?? "baseline_v0_prototype"}</dd>
          </div>
          <div>
            <dt>{t.v1Status}</dt>
            <dd>{area.v1_readiness_status ?? t.pending}</dd>
          </div>
        </dl>
      ) : null}
      {area.v1_review_blockers && area.v1_review_blockers.length > 0 ? (
        <ul className="v1-blockers">
          {area.v1_review_blockers.slice(0, 3).map((blocker) => (
            <li key={blocker}>{blocker}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function CandidateCrimeSignalPanel({
  area,
  language
}: {
  area: SafetyAreaApiProperties;
  language: Language;
}) {
  const t = translations[language];
  const signal = area.candidate_crime_signal;

  if (!signal) {
    return null;
  }

  const isAvailable = signal.status === "available";

  return (
    <section
      className={`candidate-signal ${
        isAvailable ? "candidate-signal-available" : "candidate-signal-blocked"
      }`}
      aria-label={t.candidateCrimeRate}
    >
      <header>
        <div>
          <p className="candidate-signal-kicker">{t.candidateCrimeRate}</p>
          <h3>
            {isAvailable
              ? `${formatRate(signal.crime_rate_per_1000_residents, language)} / ${t.per1000}`
              : t.noCalculation}
          </h3>
        </div>
        <span>{isAvailable ? t.candidateData : t.reviewNeeded}</span>
      </header>

      <dl>
        <div>
          <dt>{t.period}</dt>
          <dd>{signal.source_period_label}</dd>
        </div>
        <div>
          <dt>{t.population}</dt>
          <dd>{formatInteger(signal.denominator_population, language)}</dd>
        </div>
        <div>
          <dt>{t.sourceGeography}</dt>
          <dd>{signal.source_geography}</dd>
        </div>
        <div>
          <dt>{t.districtCoverage}</dt>
          <dd>{formatPercent(signal.source_overlap_percent, language)}</dd>
        </div>
      </dl>

      <p className="candidate-signal-status">
        {language === "en"
          ? buildEnglishCandidateSignalStatus(signal.status)
          : signal.rate_status_label}
      </p>
      {signal.official_records.length > 0 ? (
        <div className="candidate-records">
          <p>{t.officialAggregateRecords}</p>
          <ul>
            {signal.official_records.slice(0, 3).map((record) => (
              <li key={record.offence_code}>
                <strong>{record.offence_label}</strong>
                <span>
                  {record.source_incident_count.toLocaleString("en-IE")} division
                  incidents
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p>
        {language === "en"
          ? "Candidate crime-rate signals are shown for review and transparency. They only affect the main score after scoring admission checks pass."
          : signal.note}
      </p>
    </section>
  );
}

function buildEnglishScoreExplanation(
  explanation: NonNullable<SafetyAreaApiProperties["score_explanation"]>
) {
  const parts = [
    `Current score is ${explanation.current_score}`,
    `baseline is ${explanation.baseline_score}`
  ];

  if (explanation.total_delta_from_baseline !== 0) {
    parts.push(`total change is ${formatSigned(explanation.total_delta_from_baseline)}`);
  }

  parts.push(
    explanation.used_candidate_crime_rate
      ? "candidate crime-rate calibration is included"
      : "candidate crime-rate calibration is not used"
  );

  return `${parts.join("; ")}.`;
}

function buildEnglishScoringReadiness(area: SafetyAreaApiProperties) {
  if (area.eligible_for_v1_review) {
    return "This area is ready for v1 manual review, but it is still marked as non-production.";
  }

  if (area.candidate_score_calibration_applied) {
    return "Candidate crime-rate calibration has been applied within the prototype scoring limits.";
  }

  return "Candidate crime-rate data is not used in the main score yet because one or more admission checks are still blocked.";
}

function buildEnglishCandidateSignalStatus(status: string) {
  return status === "available"
    ? "Candidate crime-rate signal is available for review."
    : "Candidate crime-rate is not calculated for this area yet.";
}

function formatInteger(value: number | null | undefined, language: Language): string {
  return typeof value === "number" ? value.toLocaleString("en-IE") : translations[language].confirmNeeded;
}

function formatPercent(value: number | null | undefined, language: Language): string {
  return typeof value === "number" ? `${value.toFixed(2)}%` : translations[language].confirmNeeded;
}

function formatRate(value: number | null | undefined, language: Language): string {
  return typeof value === "number" ? value.toFixed(2) : translations[language].confirmNeeded;
}

function formatSigned(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}
