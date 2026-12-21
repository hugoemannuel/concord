-- Super reação (docs/adr/0113-super-reacoes.md): a mesma linha da reação, com a
-- forma ao lado. A chave (mensagem, pessoa, emoji) não muda, então normal e super
-- nunca somam duas vezes na contagem nem no badge. O binário antigo não conhece a
-- coluna e grava FALSE.
ALTER TABLE message_reactions
  ADD COLUMN IF NOT EXISTS super BOOLEAN NOT NULL DEFAULT FALSE;
