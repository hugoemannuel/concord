package richmessage

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

func problems(t *testing.T, err error) string {
	t.Helper()
	if err == nil {
		return ""
	}
	var e *Error
	if !errors.As(err, &e) {
		t.Fatalf("erro de outro tipo: %v", err)
	}
	return e.Error()
}

func TestParseEmbedsCompleto(t *testing.T) {
	embeds, err := ParseEmbeds(json.RawMessage(`[{
		"type":"rich","title":" Título ","description":"Texto","url":"https://ex.com","color":5793266,
		"timestamp":"2026-12-23T15:00:00-03:00",
		"author":{"name":"Ana","url":"https://ex.com/ana","icon_url":"https://ex.com/a.png"},
		"footer":{"text":"rodapé","icon_url":"https://ex.com/f.png"},
		"image":{"url":"https://ex.com/i.png","width":10},"thumbnail":{"url":"https://ex.com/t.png"},
		"fields":[{"name":"CPU","value":93.5,"inline":true}]}]`))
	if err != nil {
		t.Fatal(err)
	}
	e := embeds[0]
	if e.Title != "Título" || *e.Color != 5793266 || e.Timestamp != "2026-12-23T18:00:00Z" {
		t.Errorf("embed = %+v", e)
	}
	if e.Fields[0] != (Field{Name: "CPU", Value: "93.5", Inline: true}) {
		t.Errorf("campo = %+v", e.Fields[0])
	}
	if got := ImageURLs(embeds); len(got) != 4 {
		t.Errorf("imagens = %v", got)
	}
}

func TestParseEmbedsAusenteOuNulo(t *testing.T) {
	for _, raw := range []string{"", "null", "[]"} {
		if embeds, err := ParseEmbeds(json.RawMessage(raw)); err != nil || len(embeds) != 0 {
			t.Errorf("%q: %v, %v", raw, embeds, err)
		}
	}
}

// Cor e data nos jeitos que os serviços mandam.
func TestParseEmbedsCorEData(t *testing.T) {
	cases := []struct {
		color, timestamp string
		wantColor        int
		wantTimestamp    string
	}{
		{`"#ff0000"`, `"2026-12-23 10:00:00.123"`, 0xFF0000, "2026-12-23T10:00:00Z"},
		{`"255"`, `"2026-12-23T10:00:00"`, 255, "2026-12-23T10:00:00Z"},
		{`1.4037554e+07`, `"2026-12-23"`, 14037554, "2026-12-23T00:00:00Z"},
		{`0`, `null`, 0, ""},
	}
	for _, c := range cases {
		embeds, err := ParseEmbeds(json.RawMessage(`[{"title":"t","color":` + c.color + `,"timestamp":` + c.timestamp + `}]`))
		if err != nil {
			t.Errorf("%s %s: %v", c.color, c.timestamp, err)
			continue
		}
		if *embeds[0].Color != c.wantColor || embeds[0].Timestamp != c.wantTimestamp {
			t.Errorf("%s %s: %d %q", c.color, c.timestamp, *embeds[0].Color, embeds[0].Timestamp)
		}
	}
	if embeds, err := ParseEmbeds(json.RawMessage(`[{"title":"t","color":""}]`)); err != nil || embeds[0].Color != nil {
		t.Errorf("cor vazia: %v %v", embeds, err)
	}
}

// O caminho do campo e o que corrigir: é o que uma IA lê.
func TestParseEmbedsErros(t *testing.T) {
	long := strings.Repeat("a", 4000)
	cases := []struct{ name, raw, want string }{
		{"não é lista", `{"title":"x"}`, "embeds: precisa ser uma lista, veio um objeto"},
		{"item texto", `["x"]`, "embeds[0]: precisa ser um objeto, veio um texto"},
		{"item nulo", `[null]`, "embeds[0]: precisa ser um objeto, veio null"},
		{"JSON quebrado", `[{]`, "embeds: JSON inválido"},
		{"vazio", `[{"color":1}]`, "embeds[0]: está vazio"},
		{"demais", `[` + strings.Repeat(`{"title":"x"},`, 10) + `{"title":"x"}]`, "embeds: tem 11 itens; o máximo é 10"},
		{"campo sem nome", `[{"title":"x","fields":[{"name":"a","value":"b"},{"value":"b"}]}]`, "embeds[0].fields[1].name: é obrigatório"},
		{"campo texto", `[{"fields":["x"]}]`, "embeds[0].fields[0]: precisa ser um objeto, veio um texto"},
		{"campo nulo", `[{"fields":[null]}]`, "embeds[0].fields[0]: precisa ser um objeto, veio null"},
		{"inline", `[{"fields":[{"name":"a","value":"b","inline":"sim"}]}]`, "embeds[0].fields[0].inline: precisa ser true ou false, veio um texto"},
		{"título longo", `[{"title":"` + long[:257] + `"}]`, "embeds[0].title: tem 257 letras; o máximo é 256"},
		{"título lista", `[{"title":["x"]}]`, "embeds[0].title: precisa ser um texto, veio uma lista"},
		{"endereço", `[{"title":"x","url":"javascript:alert(1)"}]`, "embeds[0].url: precisa ser um endereço"},
		{"imagem", `[{"image":{"url":"file:///etc/passwd"}}]`, "embeds[0].image.url: precisa ser um endereço"},
		{"imagem texto", `[{"image":"https://ex.com/a.png"}]`, "embeds[0].image: precisa ser um objeto, veio um texto"},
		{"cor fora", `[{"title":"x","color":16777216}]`, "embeds[0].color: precisa ser um número inteiro de 0 a 16777215"},
		{"cor quebrada", `[{"title":"x","color":1.5}]`, "embeds[0].color: precisa ser um número inteiro"},
		{"cor lista", `[{"title":"x","color":[]}]`, "embeds[0].color: precisa ser um número inteiro, veio uma lista"},
		{"cor texto", `[{"title":"x","color":"#12345"}]`, "embeds[0].color: use um número"},
		{"data", `[{"title":"x","timestamp":"ontem"}]`, "embeds[0].timestamp: precisa ser uma data"},
		{"autor", `[{"author":{"url":"https://ex.com"}}]`, "embeds[0].author.name: é obrigatório"},
		{"rodapé", `[{"footer":{"icon_url":"https://ex.com"}}]`, "embeds[0].footer.text: é obrigatório"},
		{"soma", `[{"description":"` + long + `"},{"description":"` + long + `"}]`, "embeds: somam 8000 letras; o máximo é 6000"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, err := ParseEmbeds(json.RawMessage(c.raw))
			if got := problems(t, err); !strings.Contains(got, c.want) {
				t.Errorf("erro = %q, quer %q", got, c.want)
			}
		})
	}
}

func TestErrosVemTodosJuntosComTeto(t *testing.T) {
	_, err := ParseEmbeds(json.RawMessage(`[{"title":[],"url":"x"},{"color":"x"}]`))
	if got := problems(t, err); strings.Count(got, ";") != 2 {
		t.Errorf("erros = %q", got)
	}
	_, err = ParseEmbeds(json.RawMessage(`[{"fields":[` + strings.Repeat(`{},`, 24) + `{}]}]`))
	var e *Error
	if !errors.As(err, &e) || len(e.Problems) != maxProblems {
		t.Errorf("sem teto: %v", err)
	}
}

func TestTextoTiraONulo(t *testing.T) {
	embeds, err := ParseEmbeds(json.RawMessage(`[{"title":"a\u0000b","description":true}]`))
	if err != nil || embeds[0].Title != "ab" || embeds[0].Description != "true" {
		t.Errorf("%+v, %v", embeds, err)
	}
}

func TestParseComponents(t *testing.T) {
	rows, err := ParseComponents(json.RawMessage(`[
		{"type":1,"components":[{"type":2,"label":"Sim","custom_id":"sim","style":3},{"type":2,"style":5,"url":"https://ex.com","emoji":{"name":"🔗","id":null}}]},
		{"type":1,"components":[{"type":3,"custom_id":"cor","placeholder":"Escolha","min_values":0,"max_values":2,
			"options":[{"label":"Azul","value":"a","emoji":"🔵"},{"label":"Verde","value":"v","default":true}]}]}]`), false)
	if err != nil {
		t.Fatal(err)
	}
	if b := rows[0].Components; b[0].Style != 3 || b[1].Emoji != "🔗" || b[1].URL != "https://ex.com" {
		t.Errorf("botões = %+v", b)
	}
	if s := rows[1].Components[0]; len(s.Options) != 2 || *s.MinValues != 0 || !s.Options[1].Default {
		t.Errorf("lista = %+v", s)
	}
}

func TestParseComponentsErros(t *testing.T) {
	row := func(items string) string { return `[{"type":1,"components":[` + items + `]}]` }
	cases := []struct {
		name, raw string
		linksOnly bool
		want      string
	}{
		{"botão solto", `[{"type":2,"label":"x","custom_id":"x"}]`, false, "components[0].type: precisa ser 1 (linha)"},
		{"linha nula", `[null]`, false, "components[0]: precisa ser um objeto, veio null"},
		{"linha vazia", `[{"type":1,"components":[]}]`, false, "components[0].components: precisa ter ao menos um"},
		{"sem components", `[{"type":1}]`, false, "components[0].components: precisa ter ao menos um"},
		{"seis botões", row(strings.Repeat(`{"type":2},`, 5) + `{"type":2}`), false, "components[0].components: tem 6 itens; o máximo é 5"},
		{"item nulo", row(`null`), false, "components[0].components[0]: precisa ser um objeto"},
		{"tipo", row(`{"type":9}`), false, "components[0].components[0].type: precisa ser 2 (botão) ou 3 (lista)"},
		{"sem texto", row(`{"type":2,"custom_id":"a"}`), false, "components[0].components[0].label: é obrigatório quando não há emoji"},
		{"sem id", row(`{"type":2,"label":"a"}`), false, "components[0].components[0].custom_id: é obrigatório"},
		{"id repetido", row(`{"type":2,"label":"a","custom_id":"x"},{"type":2,"label":"b","custom_id":"x"}`), false, "components[0].components[1].custom_id: está repetido"},
		{"link sem endereço", row(`{"type":2,"label":"a","style":5}`), false, "components[0].components[0].url: é obrigatório"},
		{"link ruim", row(`{"type":2,"label":"a","style":5,"url":"javascript:1"}`), false, "components[0].components[0].url: precisa ser um endereço"},
		{"estilo", row(`{"type":2,"label":"a","custom_id":"x","style":6}`), false, "components[0].components[0].style: precisa ser um número inteiro de 1 a 5"},
		{"lista acompanhada", row(`{"type":3,"custom_id":"a","options":[{"label":"x","value":"x"}]},{"type":2,"label":"b","custom_id":"b"}`), false, "a lista (type 3) ocupa a linha inteira"},
		{"lista sem opções", row(`{"type":3,"custom_id":"a"}`), false, "components[0].components[0].options: precisa ter de 1 a 25"},
		{"opção repetida", row(`{"type":3,"custom_id":"a","options":[{"label":"x","value":"x"},{"label":"y","value":"x"}]}`), false, "options[1].value: está repetido"},
		{"opção nula", row(`{"type":3,"custom_id":"a","options":[null]}`), false, "options[0]: precisa ser um objeto"},
		{"mínimo", row(`{"type":3,"custom_id":"a","min_values":2,"options":[{"label":"x","value":"x"}]}`), false, "min_values: não pode passar de max_values (1)"},
		{"máximo", row(`{"type":3,"custom_id":"a","max_values":2,"options":[{"label":"x","value":"x"}]}`), false, "max_values: não pode passar do número de opções (1)"},
		{"webhook com botão", row(`{"type":2,"label":"a","custom_id":"x"}`), true, "components[0].components[0].style: webhook só aceita botão de link"},
		{"webhook com lista", row(`{"type":3,"custom_id":"a"}`), true, "components[0].components[0].type: webhook só aceita botão de link"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, err := ParseComponents(json.RawMessage(c.raw), c.linksOnly)
			if got := problems(t, err); !strings.Contains(got, c.want) {
				t.Errorf("erro = %q, quer %q", got, c.want)
			}
		})
	}
}

func TestParseMentions(t *testing.T) {
	cases := []struct {
		raw     string
		want    Mentions
		wantErr string
	}{
		{``, Mentions{Users: true}, ""},
		{`null`, Mentions{Users: true}, ""},
		{`{}`, Mentions{}, ""},
		{`{"parse":[]}`, Mentions{}, ""},
		{`{"parse":["users","roles","everyone"]}`, Mentions{true, true, true}, ""},
		{`{"parse":[],"users":["123"],"replied_user":true}`, Mentions{}, ""},
		{`{"parse":["all"]}`, Mentions{}, `allowed_mentions.parse[0]: precisa ser "users", "roles" ou "everyone"`},
		{`[]`, Mentions{Users: true}, "allowed_mentions: precisa ser um objeto, veio uma lista"},
	}
	for _, c := range cases {
		got, err := ParseMentions(json.RawMessage(c.raw))
		if got != c.want || problems(t, err) != c.wantErr {
			t.Errorf("%s: %+v, %v", c.raw, got, err)
		}
	}
}

func TestFallback(t *testing.T) {
	cases := []struct {
		name   string
		embeds []Embed
		want   string
	}{
		{"sem embed", nil, ""},
		{"título e descrição", []Embed{{Title: "Deploy", Description: "no ar"}, {Title: "outro"}}, "Deploy\nno ar"},
		{"só campos", []Embed{{Fields: []Field{{Name: "CPU", Value: "93%"}}}}, "CPU\n93%"},
		{"só imagem", []Embed{{Image: &Media{URL: "https://ex.com/a.png"}}}, "🖼️ Imagem"},
		{"link com texto", []Embed{{Description: "[`abc`](https://ex.com/c?a=1) arruma [x]"}}, "`abc` arruma [x]"},
		{"não menciona", []Embed{{Title: "@all e (@ana)", Description: "a@b.com x.com/@all"}}, "@\u200ball e (@\u200bana)\na@b.com x.com/@all"},
	}
	for _, c := range cases {
		if got := Fallback(c.embeds); got != c.want {
			t.Errorf("%s: %q, quer %q", c.name, got, c.want)
		}
	}
	long := Fallback([]Embed{{Description: strings.Repeat("@a ", 1360)}})
	if n := len([]rune(long)); n > maxFallback {
		t.Errorf("reserva com %d letras", n)
	}
}

func TestWithProxies(t *testing.T) {
	embeds := []Embed{
		{Title: "t", Image: &Media{URL: "https://a/1"}, Thumbnail: &Media{URL: "https://a/2"},
			Author: &Author{Name: "x", IconURL: "https://a/1"}, Footer: &Footer{Text: "f", IconURL: "https://a/2"}},
		{Image: &Media{URL: "https://a/2"}},
		{Image: &Media{URL: "attachment://x.png"}},
	}
	got := WithProxies(embeds, map[string]string{"https://a/1": "/api/x/1"})
	first := got[0]
	if first.Image.ProxyURL != "/api/x/1" || first.Thumbnail != nil || first.Author.ProxyIconURL != "/api/x/1" || first.Footer.IconURL != "" {
		t.Errorf("primeiro = %+v", first)
	}
	if got[1].Description != "https://a/2" || got[2].Description != imageOnly {
		t.Errorf("embed sem a imagem = %+v, %+v", got[1], got[2])
	}
	if embeds[0].Author.ProxyIconURL != "" || embeds[0].Thumbnail == nil {
		t.Error("mexeu no original")
	}
	if copies := Proxies(got); len(copies) != 1 || copies["https://a/1"] != "/api/x/1" {
		t.Errorf("cópias = %v", copies)
	}
	if text := PlainText(got); text != "x\nt\nf\nhttps://a/2\n"+imageOnly {
		t.Errorf("texto = %q", text)
	}
}

func TestAttachmentNameEJoin(t *testing.T) {
	if name, ok := AttachmentName("attachment://foto.png"); !ok || name != "foto.png" {
		t.Errorf("nome = %q", name)
	}
	if _, ok := AttachmentName("https://ex.com"); ok {
		t.Error("endereço comum não é anexo")
	}
	if Join(nil, nil) != nil {
		t.Error("sem problema, sem erro")
	}
	if got := Join(Invalid("a", "x"), nil, Invalid("b", "y")).Error(); got != "a: x; b: y" {
		t.Errorf("Join = %q", got)
	}
	other := errors.New("banco")
	if Join(Invalid("a", "x"), other) != other {
		t.Error("erro de outro tipo passa direto")
	}
}

func TestParseTextELink(t *testing.T) {
	if s, err := ParseText(json.RawMessage(`" oi "`), "content", 5); s != "oi" || err != nil {
		t.Errorf("%q, %v", s, err)
	}
	if s, err := ParseText(nil, "content", 5); s != "" || err != nil {
		t.Errorf("ausente: %q, %v", s, err)
	}
	if _, err := ParseText(json.RawMessage(`["x"]`), "content", 5); problems(t, err) != "content: precisa ser um texto, veio uma lista" {
		t.Errorf("lista: %v", err)
	}
	if _, err := ParseLink(json.RawMessage(`"ftp://x"`), "avatar_url"); !strings.HasPrefix(problems(t, err), "avatar_url: precisa ser um endereço") {
		t.Errorf("link: %v", err)
	}
	if s, err := ParseLink(json.RawMessage(`"https://ex.com/a"`), "avatar_url"); s != "https://ex.com/a" || err != nil {
		t.Errorf("%q, %v", s, err)
	}
}

// O Uptime Kuma manda a hora da queda como <t:unix:F>.
func TestMarcaDeDataDoDiscordViraTexto(t *testing.T) {
	for in, want := range map[string]string{
		`"caiu <t:1766512800:F>"`: "caiu 23/12/2025 15:00",
		`"<t:0> <t:x> <time>"`:    "31/12/1969 21:00 <t:x> <time>",
	} {
		if got, err := ParseText(json.RawMessage(in), "content", 100); got != want || err != nil {
			t.Errorf("%s: %q, %v", in, got, err)
		}
	}
}
