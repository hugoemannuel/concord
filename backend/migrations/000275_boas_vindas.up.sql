-- Boas-vindas guiadas do servidor (ADR 0119): mensagem, regras que precisam de
-- aceite e perguntas que dão cargos. Sem linha, ou com enabled falso, nada muda.

-- O que o dono montou, lido e gravado inteiro. rules: lista de textos; questions:
-- perguntas com respostas e os cargos de cada uma; role_setters: quem pôs cada
-- cargo (cargo -> pessoa), para conferir de novo quando alguém responde.
-- rules_version sobe quando o dono pede novo aceite.
CREATE TABLE IF NOT EXISTS server_boas_vindas (
    server_id UUID PRIMARY KEY REFERENCES servers (id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    message TEXT NOT NULL DEFAULT '',
    channel_ids JSONB NOT NULL DEFAULT '[]',
    rules JSONB NOT NULL DEFAULT '[]',
    questions JSONB NOT NULL DEFAULT '[]',
    role_setters JSONB NOT NULL DEFAULT '{}',
    rules_version INT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Onde cada pessoa parou. Só tem linha quem entrou com as boas-vindas ligadas (ou
-- abriu as perguntas por vontade própria): quem já era membro não tem e não é
-- barrado. voluntary: a linha é de um membro antigo, e novo aceite não vale para ele.
-- rules_version é a versão aceita. Sair do servidor apaga a linha.
CREATE TABLE IF NOT EXISTS server_boas_vindas_members (
    server_id UUID NOT NULL,
    user_id UUID NOT NULL,
    rules_version INT NOT NULL DEFAULT 0,
    rules_accepted_at TIMESTAMPTZ,
    answers JSONB NOT NULL DEFAULT '{}',
    completed_at TIMESTAMPTZ,
    warned_at TIMESTAMPTZ,
    voluntary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (server_id, user_id),
    FOREIGN KEY (server_id, user_id) REFERENCES server_members (server_id, user_id) ON DELETE CASCADE
);

-- Os cargos que a pessoa ganhou pelas respostas. Cargo tirado (por um moderador ou
-- com o cargo apagado) sai daqui junto; se voltar pela mão de alguém, é de lá.
CREATE TABLE IF NOT EXISTS server_boas_vindas_roles (
    server_id UUID NOT NULL,
    user_id UUID NOT NULL,
    role_id UUID NOT NULL,
    PRIMARY KEY (server_id, user_id, role_id),
    FOREIGN KEY (server_id, user_id, role_id) REFERENCES member_roles (server_id, user_id, role_id) ON DELETE CASCADE
);
