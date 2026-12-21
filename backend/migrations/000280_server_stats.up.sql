-- Estatísticas do servidor (internal/serverstats, docs/adr/0120): totais por
-- dia de Brasília, gravados por um processo quando o dia fecha. A tela lê só
-- daqui, nunca da tabela de mensagens.

-- Uma linha só: desde quando o servidor anota voz, entradas e saídas, até que
-- dia já fechou e até onde o passado foi preenchido.
CREATE TABLE IF NOT EXISTS server_stats_state (
    id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
    since DATE NOT NULL,
    closed_through DATE NOT NULL,
    filled_from DATE NOT NULL
);

INSERT INTO server_stats_state (since, closed_through, filled_from)
SELECT hoje, hoje - 1, hoje FROM (SELECT (NOW() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje) t
ON CONFLICT DO NOTHING;

-- members: quantos eram quando o dia fechou (NULL no passado preenchido).
-- Avaliados 13 dias depois (NULL até lá): stayed, quantas das pessoas que
-- entraram no dia ainda são membros; returned, quantas delas participaram entre
-- o 7º e o 13º dia.
CREATE TABLE IF NOT EXISTS server_stats_days (
    server_id UUID NOT NULL REFERENCES servers (id) ON DELETE CASCADE,
    day DATE NOT NULL,
    members INT,
    joins INT NOT NULL DEFAULT 0,
    leaves INT NOT NULL DEFAULT 0,
    messages INT NOT NULL DEFAULT 0,
    active INT NOT NULL DEFAULT 0,
    voice_seconds BIGINT NOT NULL DEFAULT 0,
    stayed INT,
    returned INT,
    PRIMARY KEY (server_id, day)
);

CREATE TABLE IF NOT EXISTS server_stats_channels (
    server_id UUID NOT NULL REFERENCES servers (id) ON DELETE CASCADE,
    day DATE NOT NULL,
    channel_id UUID NOT NULL REFERENCES channels (id) ON DELETE CASCADE,
    messages INT NOT NULL DEFAULT 0,
    voice_seconds BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (server_id, day, channel_id)
);
CREATE INDEX IF NOT EXISTS idx_server_stats_channels_channel ON server_stats_channels (channel_id);

-- people: quantas pessoas participaram naquela hora do dia (0 a 23).
CREATE TABLE IF NOT EXISTS server_stats_hours (
    server_id UUID NOT NULL REFERENCES servers (id) ON DELETE CASCADE,
    day DATE NOT NULL,
    hour SMALLINT NOT NULL CHECK (hour BETWEEN 0 AND 23),
    people INT NOT NULL,
    PRIMARY KEY (server_id, day, hour)
);

-- Quem participou, só para contar pessoas distintas num período (o piso de 5
-- pessoas). Nunca sai na API, some com a conta e é apagada em 90 dias.
-- hours: um bit por hora do dia (bit 0 = meia-noite).
CREATE TABLE IF NOT EXISTS server_stats_people (
    server_id UUID NOT NULL REFERENCES servers (id) ON DELETE CASCADE,
    day DATE NOT NULL,
    channel_id UUID NOT NULL REFERENCES channels (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    hours INT NOT NULL,
    PRIMARY KEY (server_id, day, channel_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_server_stats_people_user ON server_stats_people (user_id);
CREATE INDEX IF NOT EXISTS idx_server_stats_people_channel ON server_stats_people (channel_id);

-- Entradas (+1) e saídas (-1) do dia, sem dizer de quem: o fechamento soma e
-- apaga. Só INSERT, para duas entradas ao mesmo tempo não esperarem uma pela
-- outra, e sem FK: ela travaria o servidor, e sair dele enquanto é apagado
-- acabaria em deadlock. O que sobra de um servidor apagado some no fechamento.
CREATE TABLE IF NOT EXISTS server_stats_moves (
    server_id UUID NOT NULL,
    day DATE NOT NULL,
    delta SMALLINT NOT NULL CHECK (delta IN (-1, 1))
);
CREATE INDEX IF NOT EXISTS idx_server_stats_moves_day ON server_stats_moves (day);

-- Bot não conta, e quem cria o servidor não "entrou" nele. O INSERT sai do
-- SELECT em servers: na cascata de um servidor apagado não há linha, então
-- nada é gravado. Conta excluída já não está em users e conta como saída.
CREATE OR REPLACE FUNCTION server_stats_count_move() RETURNS trigger AS $$
DECLARE
    m server_members%ROWTYPE;
BEGIN
    IF TG_OP = 'INSERT' THEN m := NEW; ELSE m := OLD; END IF;
    INSERT INTO server_stats_moves (server_id, day, delta)
    SELECT s.id, (NOW() AT TIME ZONE 'America/Sao_Paulo')::date, CASE TG_OP WHEN 'INSERT' THEN 1 ELSE -1 END
    FROM servers s
    WHERE s.id = m.server_id
      AND NOT (TG_OP = 'INSERT' AND s.owner_id = m.user_id)
      AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = m.user_id AND (u.is_bot OR u.is_guest));
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS server_members_stats_move ON server_members;
CREATE TRIGGER server_members_stats_move
AFTER INSERT OR DELETE ON server_members
FOR EACH ROW EXECUTE FUNCTION server_stats_count_move();
