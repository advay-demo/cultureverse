CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS entities_title_trgm_idx
  ON entities USING gin (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS entities_subtitle_trgm_idx
  ON entities USING gin (subtitle gin_trgm_ops);

CREATE INDEX IF NOT EXISTS entities_summary_trgm_idx
  ON entities USING gin (summary gin_trgm_ops);

CREATE INDEX IF NOT EXISTS relationships_traversal_out_idx
  ON relationships (source_entity_id, is_factual, confidence DESC, target_entity_id);

CREATE INDEX IF NOT EXISTS relationships_traversal_in_idx
  ON relationships (target_entity_id, is_factual, confidence DESC, source_entity_id);
