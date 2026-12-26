-- Uso do app (internal/usageobs, docs/adr/0137): quantas pessoas voltam e quais
-- funções são usadas. Só o nome da função, de uma lista fechada, e a contagem.
-- O painel lê apenas os totais (usage_*_totals e usage_signups), sem ninguém.

-- Quantas vezes a pessoa usou a função no dia (de Brasília). Some com a conta e
-- é apagada em 31 dias.
CREATE TABLE IF NOT EXISTS usage_people (
    day DATE NOT NULL,
    feature TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    times INT NOT NULL CHECK (times > 0),
    PRIMARY KEY (day, feature, user_id)
);
CREATE INDEX IF NOT EXISTS idx_usage_people_user ON usage_people (user_id);

-- Em que app a pessoa esteve de fato no dia, por quantos minutos e em que versão
-- (a última do dia). Mesma regra: some com a conta e é apagada em 31 dias.
CREATE TABLE IF NOT EXISTS usage_presence (
    day DATE NOT NULL,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform IN ('windows', 'linux', 'web', 'android')),
    app_version TEXT NOT NULL,
    minutes INT NOT NULL CHECK (minutes > 0),
    PRIMARY KEY (day, user_id, platform)
);
CREATE INDEX IF NOT EXISTS idx_usage_presence_user ON usage_presence (user_id);

-- Pessoas distintas nos `days` dias que terminam em `day`. slice: 'todos',
-- 'com_sinal' (app que já conta), 'com_sinal_pc' (o mesmo, sem o Android),
-- 'plataforma' ou 'versao'; value só nos dois últimos.
CREATE TABLE IF NOT EXISTS usage_active_totals (
    day DATE NOT NULL,
    days SMALLINT NOT NULL CHECK (days IN (1, 7, 30)),
    slice TEXT NOT NULL,
    value TEXT NOT NULL DEFAULT '',
    people INT NOT NULL,
    PRIMARY KEY (day, days, slice, value)
);

-- Só na janela de 30 dias (NULL na de 7): returnable, quem usou a primeira vez há
-- pelo menos 7 dias; returned, quantas delas usaram de novo 7 dias ou mais depois.
CREATE TABLE IF NOT EXISTS usage_feature_totals (
    day DATE NOT NULL,
    days SMALLINT NOT NULL CHECK (days IN (7, 30)),
    feature TEXT NOT NULL,
    people INT NOT NULL,
    times BIGINT NOT NULL,
    returnable INT,
    returned INT,
    PRIMARY KEY (day, days, feature)
);

-- Contas criadas no dia e quantas delas estavam ativas no dia seguinte (d1), do
-- 7º ao 13º dia (d7) e do 30º ao 36º (d30); NULL até o prazo passar.
CREATE TABLE IF NOT EXISTS usage_signups (
    day DATE PRIMARY KEY,
    signups INT NOT NULL,
    d1 INT,
    d7 INT,
    d30 INT
);

-- Desde que dia cada função é contada: antes dele, zero é "não medimos".
CREATE TABLE IF NOT EXISTS usage_feature_since (
    feature TEXT PRIMARY KEY,
    day DATE NOT NULL
);

-- Uma linha só. first_day: o primeiro dia tirado do banco (120 dias antes);
-- signals_since: o dia em que o servidor e os apps começaram a contar;
-- closed_through: o último dia fechado.
CREATE TABLE IF NOT EXISTS usage_state (
    id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
    first_day DATE NOT NULL,
    signals_since DATE NOT NULL,
    closed_through DATE NOT NULL
);
INSERT INTO usage_state (first_day, signals_since, closed_through)
SELECT hoje - 120, hoje, hoje - 121 FROM (SELECT (NOW() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje) t
ON CONFLICT DO NOTHING;

-- O fechamento lê um dia por vez: o BRIN (poucos KB) acha o trecho sem varrer a
-- tabela, porque as linhas entram em ordem de data.
CREATE INDEX IF NOT EXISTS idx_messages_created_brin ON messages USING BRIN (created_at) WITH (autosummarize = on);
CREATE INDEX IF NOT EXISTS idx_message_reactions_created_brin ON message_reactions USING BRIN (created_at) WITH (autosummarize = on);
CREATE INDEX IF NOT EXISTS idx_call_participants_joined_brin ON call_participants USING BRIN (joined_at) WITH (autosummarize = on);
CREATE INDEX IF NOT EXISTS idx_poll_votes_voted_brin ON poll_votes USING BRIN (voted_at) WITH (autosummarize = on);
