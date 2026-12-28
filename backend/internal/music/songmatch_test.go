package music

import (
	"slices"
	"testing"
)

func TestParseSong(t *testing.T) {
	cases := []struct{ title, channel, artist, song, query string }{
		{"MATUÊ - QUER VOAR", "30PRAUM", "matue", "quer voar", "matue quer voar"},
		{"Bohemian Rhapsody", "Queen Official", "queen", "bohemian rhapsody", "queen bohemian rhapsody"},
		{"Lady Gaga, Bruno Mars - Die With A Smile (Official Music Video)", "Lady Gaga", "lady gaga", "die with a smile", "lady gaga die with a smile"},
		{"Henrique e Juliano - LIBERDADE PROVISÓRIA - DVD Ao Vivo No Ibirapuera", "alguem", "henrique juliano", "liberdade provisoria", "henrique juliano liberdade provisoria"},
		{"Banda Calcinha Preta - Você Não Vale Nada Ao Vivo em Maceió", "alguem", "calcinha preta", "voce nao vale nada", "calcinha preta voce nao vale nada"},
		{"Filipe Ret - Corte Americano part. L7NNON", "alguem", "filipe ret", "corte americano", "filipe ret corte americano"},
		{"MC IG  - 3 Dias Virado (Video Clipe) Jorgin Deejhay", "alguem", "mc ig", "3 dias virado", "mc ig 3 dias virado"},
		{"Racionais - Vida Loka Part 2", "alguem", "racionais", "vida loka part 2", "racionais vida loka part 2"},
		{"Pink Floyd - Another Brick in the Wall, Part II", "alguem", "pink floyd", "another brick in wall part ii", "pink floyd another brick in wall part ii"},
		{"Travis Scott - FE!N ft. Playboi Carti", "alguem", "travis scott", "fein", "travis scott fein"},
		{"BTS (방탄소년단) 'Dynamite' Official MV", "HYBE LABELS", "bts", "dynamite", "bts dynamite"},
		{"Don't Stop Me Now", "Queen", "queen", "dont stop me now", "queen dont stop me now"},
		{"(I Can't Get No) Satisfaction", "The Rolling Stones", "rolling stones", "satisfaction", "rolling stones satisfaction"},
		{"Azul da Cor do Mar (Remix)", "Tim Maia", "tim maia", "azul da cor do mar", "tim maia azul da cor do mar remix"},
		{"LUGAR SECRETO | CLIPE OFICIAL | EP CÉU | GABRIELA ROCHA", "Gabriela Rocha", "gabriela rocha", "lugar secreto", "gabriela rocha lugar secreto"},
		{"Oasis - Live Forever", "alguem", "oasis", "live forever", "oasis live forever"},
	}
	for _, c := range cases {
		s := parseSong(Track{Title: c.title, Artist: c.channel})
		if got := join(s.artist); got != c.artist {
			t.Errorf("%s: artista %q", c.title, got)
		}
		if got := join(s.title); got != c.song {
			t.Errorf("%s: música %q", c.title, got)
		}
		if got := s.query(); got != c.query {
			t.Errorf("%s: pergunta %q", c.title, got)
		}
	}
}

func TestSameRecording(t *testing.T) {
	cases := []struct {
		name      string
		asked     Track
		studio    float64
		title, by string
		length    float64
		want      bool
	}{
		{"mesma música noutra conta", queen, 0, "Queen - Bohemian Rhapsody", "alguem", 358, true},
		{"artista só na conta", queen, 0, "Bohemian Rhapsody", "Queen", 357, true},
		{"postada pelo próprio artista", queen, 0, "Bohemian Rhapsody", "Queen", 353, true},
		{"do artista, mas longe", queen, 0, "Bohemian Rhapsody", "Queen", 349, false},
		{"do artista, com outra coisa no título", queen, 0, "Bohemian Rhapsody (Rehearsal)", "Queen", 353, false},
		{"cheio de outros nomes, só com a duração de estúdio", queen, 300, "Queen Bohemian Rhapsody, com João e Maria", "alguem", 300, false},
		{"trecho de 30 s", queen, 0, "Bohemian Rhapsody", "Queen", 30, false},
		{"cover com o mesmo título", queen, 0, "Bohemian Rhapsody (Queen)", "Academic choir", 353, false},
		{"mistura de duas", queen, 0, "Queen - Bohemian Rhapsody x Numb", "alguem", 360, false},
		{"remix numa palavra só", queen, 0, "Queen - Bohemian Rhapsody [LofiRemix]", "alguem", 360, false},
		{"cheio de outros nomes e só parecida", queen, 0, "Queen Bohemian Rhapsody (DJ Ray & Gordão do PC)", "alguem", 358, false},
		{"cheio de outros nomes, mas no segundo", queen, 0, "Queen - Bohemian Rhapsody - A Night at the Opera 1975", "alguem", 360.4, true},
		{"duração longe", queen, 0, "Queen - Bohemian Rhapsody", "alguem", 300, false},
		{"versão que ninguém pediu", queen, 0, "Queen - Bohemian Rhapsody (Remix)", "alguem", 358, false},
		{"acelerada", queen, 0, "Queen - Bohemian Rhapsody speed up + grave", "alguem", 358, false},
		{"outra música do artista", queen, 0, "Queen - Radio Ga Ga", "Queen", 358, false},
		{"mesmo nome, outro artista", queen, 0, "Bohemian Rhapsody", "Banda Cover do Zé", 358, false},
		{"duração real da música", queen, 300, "Queen - Bohemian Rhapsody", "alguem", 301, true},
		{"ao vivo no lugar da de estúdio", queen, 300, "Queen - Bohemian Rhapsody (Live)", "alguem", 301, false},
		{"remix com a duração real", queen, 300, "Queen - Bohemian Rhapsody (Remix)", "alguem", 301, false},
		{"a mesma gravação sem dizer que é ao vivo", dvd, 0, "MEU PEDAÇO DE PECADO - João Gomes", "alguem", 160, true},
		{"parecida, mas não a mesma", dvd, 0, "MEU PEDAÇO DE PECADO - João Gomes", "alguem", 153, false},
		{"sem a ao vivo, a de estúdio", dvd, 141, "João Gomes - Meu Pedaço de Pecado", "alguem", 141, true},
		{"nome junto", Track{Title: "NX Zero - Razões e Emoções", DurationMs: 220_000}, 0, "NxZero - Razoes e Emocoes", "alguem", 220, true},
		{"& no lugar do e", Track{Title: "Henrique e Juliano - Supera", DurationMs: 180_000}, 0, "Supera", "Henrique & Juliano", 180, true},
		{"ao vivo com a duração de estúdio", dvd, 141, "João Gomes - Meu Pedaço de Pecado (Ao Vivo)", "alguem", 141, false},
		{"live no nome da música", Track{Title: "Oasis - Live Forever", DurationMs: 290_000}, 276, "Oasis - Live Forever", "alguem", 276, true},
		{"parte 1 no lugar da 2", Track{Title: "Racionais - Vida Loka Parte 2", DurationMs: 330_000}, 0, "Racionais - Vida Loka Parte 1", "alguem", 330, false},
		{"quem pediu o remix recebe o remix", Track{Title: "Azul (Remix)", Artist: "Tim Maia", DurationMs: 220_000}, 0, "Tim Maia - Azul (rmx)", "alguem", 219.7, true},
		{"sem palavra para comparar", Track{Title: "!!!", Artist: "alguem", DurationMs: 200_000}, 0, "!!!", "alguem", 200, false},
		{"sem duração", Track{Title: "Azul", Artist: "x"}, 0, "Azul", "alguem", 200, false},
	}
	for _, c := range cases {
		c.asked.Artist = firstOf(c.asked.Artist, "canal")
		got := ranked(c.asked, []ytInfo{{Title: c.title, Uploader: c.by, Duration: &c.length, URL: "https://sc/1"}}, c.studio)
		if (len(got) == 1) != c.want {
			t.Errorf("%s: %v", c.name, !c.want)
		}
	}
}

var dvd = Track{Title: "João Gomes Cantor - MEU PEDAÇO DE PECADO - João Gomes (DVD Ao Vivo em Fortaleza)", DurationMs: 161_000}

// A gravação pedida ganha da de estúdio; entre iguais, a de título mais limpo.
func TestRankedPutsTheAskedRecordingFirst(t *testing.T) {
	found := []ytInfo{
		{Title: "João Gomes - Meu Pedaço de Pecado", Duration: sec(141), URL: "https://sc/estudio"},
		{Title: "João Gomes - Meu Pedaço de Pecado (Ao Vivo) no sitio", Duration: sec(161), URL: "https://sc/vivo-sujo"},
		{Title: "João Gomes - Meu Pedaço de Pecado (Ao Vivo)", Duration: sec(161), URL: "https://sc/vivo"},
	}
	var urls []string
	for _, e := range ranked(dvd, found, 141) {
		urls = append(urls, e.URL)
	}
	if !slices.Equal(urls, []string{"https://sc/vivo", "https://sc/vivo-sujo", "https://sc/estudio"}) {
		t.Fatalf("ordem = %v", urls)
	}
}
