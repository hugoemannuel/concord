-- NOT VALID: os anexos acima de 25 MB que já existem continuam; só os novos obedecem.
ALTER TABLE message_attachments DROP CONSTRAINT IF EXISTS message_attachments_size_bytes_check;
ALTER TABLE message_attachments
    ADD CONSTRAINT message_attachments_size_bytes_check CHECK (size_bytes BETWEEN 1 AND 26214400) NOT VALID;
