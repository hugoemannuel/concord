-- A parte do fundo do servidor feita à mão (#943, ADR 0148): cores do fundo, da borda e do
-- texto, desfoque e posição da imagem. Aditiva: o backend antigo ignora a coluna, e
-- theme_starter segue com o fundo pronto que os apps antigos mostram.
ALTER TABLE server_profiles
    ADD COLUMN theme_custom JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD CONSTRAINT server_profiles_theme_custom_check CHECK (jsonb_typeof(theme_custom) = 'object');
