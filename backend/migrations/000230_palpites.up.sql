-- Palpites por pontos nas lives (internal/palpite, ADR 0081).
-- Spec: docs/superpowers/specs/2026-12-03-palpites-e-riot-design.md
-- Pontos não valem dinheiro e não têm nenhuma ligação com os créditos.

-- Cada palpite sobre a live de quem transmite (sharer_id) numa call. Conta
-- excluída fica nula (o palpite segue e paga os outros). Modo lol: a conta
-- da Riot fixada quando o palpite abre (a mostrada no painel, o PUUID e a
-- plataforma: trocar ou apagar o vínculo depois não muda o palpite), a
-- partida (<PLATAFORMA>_<gameId>) e quando ela começou.
CREATE TABLE IF NOT EXISTS palpites (
    id UUID PRIMARY KEY,
    call_id UUID NOT NULL,
    sharer_id UUID REFERENCES users (id) ON DELETE SET NULL,
    opener_id UUID REFERENCES users (id) ON DELETE SET NULL,
    pergunta TEXT NOT NULL,
    opcao_a TEXT NOT NULL,
    opcao_b TEXT NOT NULL,
    modo TEXT NOT NULL CHECK (modo IN ('manual', 'lol')),
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'locked', 'resolved', 'cancelled')),
    vencedora TEXT NOT NULL DEFAULT '' CHECK (vencedora IN ('', 'a', 'b')),
    fecha_em TIMESTAMPTZ NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    travado_em TIMESTAMPTZ,
    resolvido_em TIMESTAMPTZ,
    -- Quando a live sumiu (limpa se ela voltar): o manual tem 30 min depois.
    live_acabou_em TIMESTAMPTZ,
    riot_conta TEXT NOT NULL DEFAULT '',
    riot_puuid TEXT NOT NULL DEFAULT '',
    riot_plataforma TEXT NOT NULL DEFAULT '',
    riot_partida TEXT NOT NULL DEFAULT '',
    riot_inicio TIMESTAMPTZ,
    -- Última conferência na Riot (o modo lol confere a cada 30 s).
    riot_conferido_em TIMESTAMPTZ,
    -- Limite de taxa da Riot: não confere até riot_espera_ate; o total
    -- esperado (segundos) não conta nos 15 min de espera da partida.
    riot_espera_ate TIMESTAMPTZ,
    riot_espera_seg INT NOT NULL DEFAULT 0
);
-- Um palpite ativo por live.
CREATE UNIQUE INDEX IF NOT EXISTS palpites_um_ativo_por_live
    ON palpites (call_id, sharer_id) WHERE status IN ('open', 'locked');
-- A lista da call e o tick dos ativos.
CREATE INDEX IF NOT EXISTS palpites_call ON palpites (call_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS palpites_ativos ON palpites (status) WHERE status IN ('open', 'locked');

-- A aposta de cada pessoa: um lado só, pode aumentar enquanto aberto.
CREATE TABLE IF NOT EXISTS palpite_apostas (
    palpite_id UUID NOT NULL REFERENCES palpites (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    opcao TEXT NOT NULL CHECK (opcao IN ('a', 'b')),
    pontos INT NOT NULL CHECK (pontos > 0),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (palpite_id, user_id)
);

-- Saldo de pontos materializado: muda na mesma transação dos lançamentos e
-- nunca fica negativo.
CREATE TABLE IF NOT EXISTS palpite_pontos_saldos (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    pontos BIGINT NOT NULL DEFAULT 0 CHECK (pontos >= 0),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- O razão dos pontos: só inserção. pontos com sinal, do ponto de vista da
-- pessoa; chave única torna cada lançamento idempotente (inicial:<pessoa>,
-- premio:<palpite>:<pessoa>, devolucao:<palpite>:<pessoa>...). Como os pontos
-- passam a ser ganhos fica para depois: um tipo novo entra no CHECK.
CREATE TABLE IF NOT EXISTS palpite_pontos_lancamentos (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users (id) ON DELETE SET NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('inicial', 'aposta', 'premio', 'devolucao')),
    pontos INT NOT NULL CHECK (pontos <> 0),
    palpite_id UUID REFERENCES palpites (id) ON DELETE SET NULL,
    chave TEXT NOT NULL UNIQUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS palpite_pontos_lancamentos_user
    ON palpite_pontos_lancamentos (user_id, id DESC);
