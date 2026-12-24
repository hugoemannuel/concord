DROP TABLE IF EXISTS message_external_images;
DROP TABLE IF EXISTS external_images;
DROP INDEX IF EXISTS idx_messages_interaction_user;
ALTER TABLE messages
    DROP COLUMN IF EXISTS embeds,
    DROP COLUMN IF EXISTS components,
    DROP COLUMN IF EXISTS author_name,
    DROP COLUMN IF EXISTS author_avatar_url,
    DROP COLUMN IF EXISTS interaction,
    DROP COLUMN IF EXISTS content_is_fallback,
    DROP COLUMN IF EXISTS suppress_mentions;
-- users.bot_kind fica: é dividida com a tarefa dos bots, que a remove.
