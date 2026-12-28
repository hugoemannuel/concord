DROP TABLE IF EXISTS apm_render_versions;
DROP TABLE IF EXISTS apm_query_windows;
DROP TABLE IF EXISTS apm_queries;
DROP TABLE IF EXISTS apm_minutes;
ALTER TABLE apm_endpoint_windows
    DROP COLUMN IF EXISTS statuses,
    DROP COLUMN IF EXISTS errors_5xx;
