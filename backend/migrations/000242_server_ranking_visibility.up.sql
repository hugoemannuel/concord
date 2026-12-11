-- Rank global de servidores (#756): mostrar nome e ícone para quem não é
-- membro. Vem ligado para todos; desligado, o servidor continua no rank como
-- "Servidor oculto" (internal/serverranking).
ALTER TABLE servers ADD COLUMN show_in_ranking BOOLEAN NOT NULL DEFAULT TRUE;
