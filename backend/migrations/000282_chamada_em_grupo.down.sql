-- O histórico fica como DM da conversa: o código antigo só conhece os dois tipos.
UPDATE calls SET type = 'dm' WHERE type = 'group';

ALTER TABLE calls DROP CONSTRAINT IF EXISTS calls_type_check;
ALTER TABLE calls ADD CONSTRAINT calls_type_check CHECK (type IN ('dm', 'channel'));

ALTER TABLE calls DROP CONSTRAINT IF EXISTS calls_check;
ALTER TABLE calls ADD CONSTRAINT calls_check CHECK (
    (
        type = 'dm'
        AND conversation_id IS NOT NULL
        AND channel_id IS NULL
        AND server_id IS NULL
    )
    OR
    (
        type = 'channel'
        AND conversation_id IS NULL
        AND channel_id IS NOT NULL
        AND server_id IS NOT NULL
    )
);
