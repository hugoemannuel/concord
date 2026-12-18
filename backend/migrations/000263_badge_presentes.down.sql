DELETE FROM user_badges WHERE category = 'presentes';
ALTER TABLE user_badge_stats DROP COLUMN IF EXISTS gifts_caught;
