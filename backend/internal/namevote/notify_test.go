package namevote

import "testing"

func opt(id, name string, votes int) Option { return Option{ID: id, Name: name, Votes: votes} }

func TestResultMessageVencedorEPodio(t *testing.T) {
	got := resultMessage(Tally{Options: []Option{opt("1", "Varanda", 19), opt("2", "Resenha", 46), opt("3", "Quintal", 31), opt("4", "Toca", 56-56)}, Total: 96})
	want := "**A votação do nome terminou.** O mais votado pela galera foi **Resenha**, com 46 de 96 votos (48%).\n" +
		"Pódio: 1º Resenha (46) · 2º Quintal (31) · 3º Varanda (19)\n" +
		"96 pessoas votaram e 4 nomes foram sugeridos. Hora de preparar o lançamento oficial com o nome novo."
	if got != want {
		t.Fatalf("mensagem:\n%s\nquer:\n%s", got, want)
	}
}

func TestResultMessageEmpate(t *testing.T) {
	got := resultMessage(Tally{Options: []Option{opt("1", "Toca", 10), opt("2", "Roda", 10), opt("3", "Quintal", 3)}, Total: 23})
	want := "**A votação do nome terminou empatada** entre Roda e Toca, com 10 votos cada.\n" +
		"Pódio: 1º Roda (10) · 1º Toca (10) · 3º Quintal (3)\n" +
		"23 pessoas votaram e 3 nomes foram sugeridos. Hora de preparar o lançamento oficial com o nome novo."
	if got != want {
		t.Fatalf("mensagem:\n%s\nquer:\n%s", got, want)
	}
}

func TestResultMessageSemVotos(t *testing.T) {
	if got := resultMessage(Tally{Options: []Option{opt("1", "Toca", 0)}}); got != "**A votação do nome terminou** sem votos." {
		t.Fatalf("mensagem = %q", got)
	}
}
