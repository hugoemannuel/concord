-- Atribuição automática de cargo a novos membros (issue #975).
-- Defesa em profundidade: @everyone, Bots, cargos gerenciados de bot e cargos
-- com permissão de Administrador (1 << 7 = 128) nunca podem ser automáticos.
ALTER TABLE roles ADD COLUMN IF NOT EXISTS auto_assign BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE roles DROP CONSTRAINT IF EXISTS roles_auto_assign_safe_check;
ALTER TABLE roles ADD CONSTRAINT roles_auto_assign_safe_check
  CHECK (NOT auto_assign OR (NOT is_default AND NOT is_system AND bot_id IS NULL AND (permissions & 128) = 0));
