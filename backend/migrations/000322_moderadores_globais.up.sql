-- Moderador global: suspende e bane contas da Salinha inteira pelo perfil
-- (ADR 0160). Quem dá e tira é o time, e cada mudança fica na auditoria.
CREATE TABLE global_moderators (
    user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Punição de um moderador global: outro moderador pode trocar ou tirar. As do
-- time (e as anteriores a esta migration) só o time mexe.
ALTER TABLE account_punishments ADD COLUMN by_moderator BOOLEAN NOT NULL DEFAULT false;
