-- Quando a pessoa avisada viu o aviso pela primeira vez (o cartão carregou para ela).
ALTER TABLE report_notices ADD COLUMN seen_at TIMESTAMPTZ;
