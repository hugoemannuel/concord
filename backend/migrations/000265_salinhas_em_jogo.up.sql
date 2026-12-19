-- Salinhas em Jogo (#829): vagas e duelos entre servidores.
-- A opção vem ligada para todos (servidor novo também); desligada, o servidor
-- não publica nem vê as partidas dos outros (internal/salinhasemjogo).
ALTER TABLE servers ADD COLUMN IF NOT EXISTS salinhas_em_jogo BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS sej_matches (
    id UUID PRIMARY KEY,
    -- vagas: completar o time; duelo: servidor contra servidor.
    kind TEXT NOT NULL CHECK (kind IN ('vagas', 'duelo')),
    server_id UUID NOT NULL REFERENCES servers (id) ON DELETE CASCADE,
    channel_id UUID NOT NULL REFERENCES channels (id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    game TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    starts_at TIMESTAMPTZ NOT NULL,
    -- vagas: jogadores no total; duelo: jogadores por lado.
    team_size INT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'cancelled', 'ended')),
    -- Duelo: o servidor que aceitou o desafio (nulo até alguém aceitar).
    challenger_server_id UUID NULL REFERENCES servers (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sej_matches_open ON sej_matches (status, starts_at);
CREATE INDEX IF NOT EXISTS idx_sej_matches_server ON sej_matches (server_id) WHERE status = 'open';

-- Um lugar por linha: pegar é um UPDATE condicional na primeira linha livre.
CREATE TABLE IF NOT EXISTS sej_seats (
    match_id UUID NOT NULL REFERENCES sej_matches (id) ON DELETE CASCADE,
    side CHAR(1) NOT NULL CHECK (side IN ('a', 'b')),
    position INT NOT NULL,
    user_id UUID NULL REFERENCES users (id) ON DELETE SET NULL,
    -- "Já temos": lugar ocupado por alguém da call de quem publicou, sem nome.
    placeholder BOOLEAN NOT NULL DEFAULT FALSE,
    -- O acesso de visitante dado a quem pegou (internal/guest, ADR 0106).
    guest_pass_id UUID NULL,
    claimed_at TIMESTAMPTZ NULL,
    PRIMARY KEY (match_id, side, position),
    UNIQUE (match_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_sej_seats_user ON sej_seats (user_id) WHERE user_id IS NOT NULL;
