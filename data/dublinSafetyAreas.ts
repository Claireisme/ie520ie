import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";

import areasSeed from "@/data/runtime/areas.current.json";
import baselineAreas from "@/data/seed/areas.baseline-v0.generated.json";

export type SafetyAreaProperties = {
  id: string;
  name: string;
  type:
    | "postal_district"
    | "eircode_routing_key"
    | "local_area"
    | "gda_town_prototype";
  score: number;
  confidence: number;
  updated_at: string;
  sources: string[];
  display_color?: string;
  coverage_scope?: "dublin_core" | "greater_dublin_area";
  publication_status?: string;
  score_prep_status?: string;
  gda_publication_qa_status?: string;
  source_notes?: string[];
  score_version?: string;
  score_production_status?: string;
  eligible_for_v1_review?: boolean;
  v1_readiness_status?: string;
  v1_readiness_label?: string;
  v1_review_blockers?: string[];
  score_reason?: string;
  scoring_readiness_status?: string;
  scoring_readiness_label?: string;
  candidate_score_calibration_applied?: boolean;
  candidate_score_calibration?: {
    previous_score: number;
    calibrated_score: number;
    candidate_crime_rate_signal: number;
    candidate_crime_rate_per_1000_residents: number | null;
    max_shift: number;
    candidate_weight: number;
    eligible_for_v1_review?: boolean;
    v1_readiness_status?: string;
    production_ready: boolean;
  };
  score_explanation?: ScoreExplanation;
};

export type ScoreExplanation = {
  area_id: string;
  area_name: string;
  current_score: number;
  baseline_score: number;
  total_delta_from_baseline: number;
  score_reason: string;
  production_ready: boolean;
  production_ready_label: string;
  score_version?: string;
  score_production_status?: string;
  eligible_for_v1_review?: boolean;
  v1_readiness_status?: string;
  v1_readiness_label?: string;
  v1_review_blockers?: Array<{
    code: string;
    label: string;
    production_ready: boolean;
  }>;
  used_user_feedback: boolean;
  approved_feedback_count: number;
  used_candidate_crime_rate: boolean;
  candidate_crime_rate_delta: number;
  candidate_crime_rate_signal: number | null;
  candidate_crime_rate_per_1000_residents: number | null;
  candidate_crime_rate_production_ready: boolean;
  scoring_readiness_status: string;
  scoring_readiness_label: string;
  blocked_data: Array<{
    code: string;
    label: string;
    source_table_id: string | null;
    production_ready: boolean;
  }>;
  inputs: Array<{
    id: string;
    label: string;
    used: boolean;
    production_ready: boolean;
    contribution_label: string;
  }>;
  summary_label: string;
};

export type SafetyAreaFeatureCollection = FeatureCollection<
  Polygon | MultiPolygon,
  SafetyAreaProperties
>;

const runtimeAreas = areasSeed as SafetyAreaFeatureCollection;
const baseline = baselineAreas as SafetyAreaFeatureCollection;

export const dublinSafetyAreas =
  runtimeAreas.features.length > 0 ? runtimeAreas : baseline;
