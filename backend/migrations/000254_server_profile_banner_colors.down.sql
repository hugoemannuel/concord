ALTER TABLE server_profiles
    DROP CONSTRAINT IF EXISTS server_profiles_banner_angle_check,
    DROP CONSTRAINT IF EXISTS server_profiles_banner_colors_check,
    DROP COLUMN IF EXISTS banner_angle,
    DROP COLUMN IF EXISTS banner_colors;
