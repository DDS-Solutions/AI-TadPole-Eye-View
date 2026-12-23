import type { DatabaseSync } from 'node:sqlite';

export const EVIDENCE_RECEIPT_SCHEMA_VERSION = 8;

export function migrateEvidenceReceipts(db: DatabaseSync, appliedAt: string): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS governance_analysis_receipts (
      tenant_id TEXT NOT NULL,
      receipt_id TEXT NOT NULL,
      sequence INTEGER NOT NULL CHECK (sequence >= 1),
      analysis_kind TEXT NOT NULL,
      context_id TEXT,
      audit_intent_id TEXT NOT NULL,
      sources_json TEXT NOT NULL,
      variable_dictionaries_json TEXT NOT NULL,
      scoring_config_json TEXT NOT NULL,
      code_revision_json TEXT NOT NULL,
      bundle_json TEXT NOT NULL,
      claims_json TEXT NOT NULL,
      warnings_json TEXT NOT NULL,
      disagreement_count INTEGER NOT NULL CHECK (disagreement_count >= 0),
      suppressed_signal_count INTEGER NOT NULL CHECK (suppressed_signal_count >= 0),
      unavailable_signal_count INTEGER NOT NULL CHECK (unavailable_signal_count >= 0),
      bundle_sha256 TEXT NOT NULL CHECK (length(bundle_sha256) = 64),
      payload_sha256 TEXT NOT NULL CHECK (length(payload_sha256) = 64),
      previous_chain_hash TEXT NOT NULL CHECK (length(previous_chain_hash) = 64),
      chain_hash TEXT NOT NULL CHECK (length(chain_hash) = 64),
      created_at TEXT NOT NULL,
      created_by TEXT NOT NULL,
      PRIMARY KEY (tenant_id, receipt_id),
      UNIQUE (tenant_id, sequence)
    );

    CREATE INDEX IF NOT EXISTS governance_analysis_receipts_tenant_seq_idx
      ON governance_analysis_receipts (tenant_id, sequence DESC);

    CREATE INDEX IF NOT EXISTS governance_analysis_receipts_tenant_kind_idx
      ON governance_analysis_receipts (tenant_id, analysis_kind, created_at DESC);

    CREATE INDEX IF NOT EXISTS governance_analysis_receipts_tenant_intent_idx
      ON governance_analysis_receipts (tenant_id, audit_intent_id);

    CREATE TRIGGER IF NOT EXISTS governance_analysis_receipts_immutable_update
    BEFORE UPDATE ON governance_analysis_receipts
    BEGIN
      SELECT RAISE(ABORT, 'analysis receipts are immutable');
    END;

    CREATE TRIGGER IF NOT EXISTS governance_analysis_receipts_immutable_delete
    BEFORE DELETE ON governance_analysis_receipts
    BEGIN
      SELECT RAISE(ABORT, 'analysis receipts are immutable');
    END;
  `);

  db.prepare('INSERT INTO governance_schema_migrations (version, applied_at) VALUES (?, ?);').run(
    EVIDENCE_RECEIPT_SCHEMA_VERSION,
    appliedAt
  );
}
