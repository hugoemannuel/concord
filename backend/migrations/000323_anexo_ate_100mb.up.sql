-- Anexo do chat: de 25 MB para 100 MB por arquivo (docs/adr/0162-anexos-de-ate-100-mb.md).
ALTER TABLE message_attachments DROP CONSTRAINT IF EXISTS message_attachments_size_bytes_check;
ALTER TABLE message_attachments
    ADD CONSTRAINT message_attachments_size_bytes_check CHECK (size_bytes BETWEEN 1 AND 104857600);
