-- "Digitando" personalizado (internal/typingstyle): a animação e a frase que os
-- outros veem quando a pessoa digita. Só tem linha quem escolheu algo; sem
-- linha vale o padrão ("está digitando…" com os pontinhos).
-- phrase_id: uma das frases prontas; custom_text: a escrita pela pessoa. Uma ou outra.
CREATE TABLE typing_styles (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    animation TEXT NOT NULL,
    phrase_id TEXT NOT NULL DEFAULT '',
    custom_text TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT typing_styles_text_len CHECK (char_length(custom_text) <= 40),
    CONSTRAINT typing_styles_one_phrase CHECK (phrase_id = '' OR custom_text = '')
);
