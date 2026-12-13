-- Pedido de entrada em servidor do rank global (#783): quem vê um servidor não
-- oculto no rank pede para entrar; quem tem Gerenciar servidor aceita ou recusa
-- (internal/joinrequest). Um pendente por pessoa e servidor.
CREATE TABLE server_join_requests (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    server_id   UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status      TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'declined', 'cancelled')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at TIMESTAMPTZ,
    resolved_by UUID REFERENCES users(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX server_join_requests_one_pending
    ON server_join_requests (server_id, user_id) WHERE status = 'pending';

-- A espera depois da recusa lê a última recusa de cada pessoa no servidor.
CREATE INDEX server_join_requests_by_user
    ON server_join_requests (server_id, user_id, resolved_at DESC);
