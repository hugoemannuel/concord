ALTER TABLE server_profiles
    DROP CONSTRAINT IF EXISTS server_profiles_theme_custom_check,
    DROP COLUMN IF EXISTS theme_custom;
