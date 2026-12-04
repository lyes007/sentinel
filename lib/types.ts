export type Label = "normal" | "anomalous";
export type Risk = "low" | "medium" | "high";
export type AlertStatus = "open" | "reviewing" | "resolved" | "dismissed";
export type AttackTag = "sqli" | "xss" | "traversal" | "cmd_injection" | "other";

/** One row of the public.v_events view. */
export interface EventRow {
  id: string;
  event_id: string;
  website: string;
  observed_at: string;
  source: "proxy" | "route";
  method: string;
  path: string;
  query_redacted: string;
  status_code: number | null;
  response_time_ms: number | null;
  request_body_size: number;
  content_type_category: string;
  path_length: number;
  query_length: number;
  url_length: number;
  query_parameter_count: number;
  features: Record<string, number>;
  feature_schema_version: string;
  attack_tag: AttackTag | null;
  prediction_id: string | null;
  predicted_label: Label | null;
  anomaly_score: number | null;
  confidence: number | null;
  threshold: number | null;
  risk_level: Risk | null;
  model_version: string | null;
  processing_time_ms: number | null;
  alert_id: string | null;
  alert_severity: "medium" | "high" | null;
  alert_status: AlertStatus | null;
  created_at: string;
}

/** One row of the public.v_alerts view. */
export interface AlertRow {
  id: string;
  severity: "medium" | "high";
  title: string;
  description: string;
  status: AlertStatus;
  created_at: string;
  resolved_at: string | null;
  prediction_id: string;
  predicted_label: Label;
  confidence: number;
  anomaly_score: number;
  risk_level: Risk;
  model_version: string;
  request_event_id: string;
  event_id: string;
  website: string;
  observed_at: string;
  method: string;
  path: string;
  query_redacted: string;
  status_code: number | null;
  attack_tag: AttackTag | null;
  features: Record<string, number>;
}

export interface KeyCount {
  key: string;
  count: number;
}

/** Result of the public.dashboard_analytics() RPC. */
export interface Analytics {
  period: { from: string; to: string; bucket: string };
  summary: { total: number; normal: number; anomalous: number; anomaly_rate: number; open_alerts: number };
  timeline: { bucket: string; total: number; anomalous: number; anomaly_rate: number }[];
  methods: KeyCount[];
  statuses: KeyCount[];
  labels: KeyCount[];
  risk_levels: KeyCount[];
  attack_tags: KeyCount[];
  top_paths: { path: string; count: number; anomalous: number }[];
  top_suspicious_paths: { path: string; anomalous: number }[];
}

export interface Metrics {
  roc_auc?: number;
  pr_auc?: number;
  threshold?: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  f2?: number;
  false_positive_rate: number;
  confusion_matrix: { tn: number; fp: number; fn: number; tp: number };
}

/** One row of public.model_registry. */
export interface ModelRow {
  version: string;
  model_type: string;
  dataset: string;
  feature_schema_version: string;
  feature_names: string[];
  classes: string[];
  threshold: number;
  threshold_high: number;
  metrics: {
    test?: Metrics;
    test_at_threshold_high?: Metrics;
    test_unique_requests?: Metrics;
    minishop_controlled?: Metrics;
    test_recall_by_family?: { family: string; count: number; recall: number }[];
    test_no_pattern_anomalies?: Record<string, { count: number; recall: number }>;
    [k: string]: unknown;
  };
  trained_at: string;
  deployed_at: string;
  is_active: boolean;
}
