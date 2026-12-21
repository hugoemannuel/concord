-- Chamada da conversa em grupo (ADR 0121): calls.type aceita 'group', com a
-- conversa preenchida como na DM. Só alarga as duas checagens.
ALTER TABLE calls DROP CONSTRAINT IF EXISTS calls_type_check;
ALTER TABLE calls ADD CONSTRAINT calls_type_check CHECK (type IN ('dm', 'channel', 'group'));

ALTER TABLE calls DROP CONSTRAINT IF EXISTS calls_check;
ALTER TABLE calls ADD CONSTRAINT calls_check CHECK (
    (
        type IN ('dm', 'group')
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
