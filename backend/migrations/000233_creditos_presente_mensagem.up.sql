-- Créditos: o presente comprado para um amigo leva a mensagem opcional
-- (internal/creditos). Ela vai para o extrato de quem ganhou junto com o
-- crédito, como na transferência.
ALTER TABLE creditos_recargas ADD COLUMN IF NOT EXISTS mensagem TEXT NOT NULL DEFAULT '';
