-- Cor livre e degradê próprio do banner do servidor (#787, ADR 0099). Aditiva:
-- o backend antigo ignora as colunas; banner_preset segue com o degradê de reserva.
ALTER TABLE server_profiles
    ADD COLUMN banner_colors TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN banner_angle SMALLINT NOT NULL DEFAULT 0,
    ADD CONSTRAINT server_profiles_banner_colors_check CHECK (cardinality(banner_colors) <= 4),
    ADD CONSTRAINT server_profiles_banner_angle_check CHECK (banner_angle BETWEEN 0 AND 359);
