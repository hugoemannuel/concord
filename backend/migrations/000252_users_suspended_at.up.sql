-- Suspensão de conta pelo painel do time (ADR 0097). Nula = conta normal.
-- Com data, o login responde "conta suspensa" e a consulta da versão da sessão
-- (ADR 0039) recusa os tokens e o WebSocket. Coluna nova e nula: o backend
-- antigo a ignora (expandir e contrair).
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ NULL;
