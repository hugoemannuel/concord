ALTER TABLE roles DROP CONSTRAINT IF EXISTS roles_auto_assign_safe_check;
ALTER TABLE roles DROP COLUMN IF EXISTS auto_assign;
