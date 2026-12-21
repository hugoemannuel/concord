-- Apagar um fórum apaga cada tópico em cascata, e cada um confere quem aponta
-- para ele. Sem índice nestas duas colunas a conferência lê a tabela inteira por
-- tópico (20 s com 200 posts e 200 mil mensagens).
CREATE INDEX IF NOT EXISTS idx_messages_tts_voice_channel ON messages (tts_voice_channel_id) WHERE tts_voice_channel_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_message_attachments_channel ON message_attachments (channel_id) WHERE channel_id IS NOT NULL;
