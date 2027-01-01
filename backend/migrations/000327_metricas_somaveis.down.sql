ALTER TABLE host_metrics
    DROP COLUMN IF EXISTS db_max_connections,
    DROP COLUMN IF EXISTS oom_kills;
ALTER TABLE api_route_metrics DROP COLUMN IF EXISTS buckets;
ALTER TABLE api_metrics DROP COLUMN IF EXISTS buckets;
