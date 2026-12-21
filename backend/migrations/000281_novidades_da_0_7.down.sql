UPDATE changelog_releases SET version = '0.6.158'
WHERE version = '0.7.0' AND NOT EXISTS (SELECT 1 FROM changelog_releases WHERE version = '0.6.158');
