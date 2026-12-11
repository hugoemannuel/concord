package proposal

import (
	"strings"
	"testing"
	"time"
)

func TestIssueBodyFull(t *testing.T) {
	closed := time.Date(2026, 10, 20, 2, 0, 0, 0, time.UTC) // 19/10 23:00 em Brasília
	edited := time.Date(2026, 10, 15, 15, 0, 0, 0, time.UTC)
	reason, by := CloseManual, "Léo"
	long := strings.Repeat("x", 900)
	p := Proposal{
		Description: "Quero isso, @octocat", AuthorName: "Ana",
		CreatedAt: time.Date(2026, 10, 13, 12, 0, 0, 0, time.UTC),
		ClosedAt:  &closed, CloseReason: &reason, ClosedByName: &by, EditedAt: &edited,
		YesVotes: 3, NoVotes: 1, CommentCount: 2,
		Comments: []Comment{
			{AuthorName: "Bia", Body: "Boa ideia\nconcordo " + long, CreatedAt: closed, Attachments: []CommentAttachment{
				{Kind: "image", Filename: "tela.png", URL: "/api/proposal-comment-media/a1"},
			}},
			{AuthorName: "Caio", Body: "Eu também @ana", CreatedAt: closed},
		},
	}
	got := issueBody(p, "https://salinha.app")
	for _, want := range []string{
		"Quero isso, @\u200boctocat",
		"## Sobre a proposta",
		"| Autor | Ana |",
		"| Aberta em | 13/10/2026 |",
		"| Votação | 3 sim, 1 não (75% a favor) |",
		"| Resultado | Movida pelo time (Léo) em 19/10/2026 |",
		"| Comentários | 2 |",
		"| Editada em | 15/10/2026 |",
		"## Discussão no card (2)",
		"**Bia** · 19/10/2026 às 23:00\nBoa ideia\nconcordo " + long,
		"![tela.png](https://salinha.app/api/proposal-comment-media/a1)",
		"**Caio** · 19/10/2026 às 23:00\nEu também @\u200bana",
		"Criada automaticamente a partir de uma proposta da comunidade.",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("corpo sem %q:\n%s", want, got)
		}
	}
	if strings.Contains(got, "<details>") {
		t.Errorf("a discussão fica visível, sem bloco recolhido:\n%s", got)
	}
}

func TestIssueBodyMinimal(t *testing.T) {
	got := issueBody(Proposal{AuthorName: "Ana"}, "")
	for _, want := range []string{"_Sem descrição._", "| Votação | 0 sim, 0 não |", "Prazo da votação encerrado"} {
		if !strings.Contains(got, want) {
			t.Errorf("corpo sem %q:\n%s", want, got)
		}
	}
	for _, not := range []string{"Discussão no card", "Editada em", "% a favor"} {
		if strings.Contains(got, not) {
			t.Errorf("corpo não deveria ter %q:\n%s", not, got)
		}
	}
}

func TestIssueBodyDiscussionLimit(t *testing.T) {
	comments := make([]Comment, issueMaxComments+2)
	for i := range comments {
		comments[i] = Comment{AuthorName: "Ana", Body: "oi"}
	}
	got := issueBody(Proposal{Comments: comments}, "")
	if !strings.Contains(got, "Discussão no card (27)") ||
		!strings.Contains(got, "Os outros 2 comentários seguem abaixo, como comentários da issue.") {
		t.Errorf("limite de comentários:\n%s", got)
	}
	if strings.Count(got, "**Ana**") != issueMaxComments {
		t.Errorf("esperava %d comentários no corpo", issueMaxComments)
	}
	if n := len(issueBodyComments(comments)); n != issueMaxComments {
		t.Errorf("issueBodyComments: %d", n)
	}
}

func TestIssueComment(t *testing.T) {
	at := time.Date(2026, 12, 9, 13, 40, 0, 0, time.UTC) // 10:40 em Brasília
	c := Comment{
		AuthorName: "Mugis", Body: "  beleza, vou pegar  ", CreatedAt: at,
		ReplyTo: &CommentReply{AuthorName: "Katchau", Body: "Esse no caso\nseria o Rocket League"},
		Attachments: []CommentAttachment{
			{Kind: "image", Filename: "a[1].png", URL: "/api/proposal-comment-media/a1"},
			{Kind: "video", Filename: "clipe.mp4", URL: "/api/proposal-comment-media/v1"},
		},
	}
	got := issueComment(c, "https://s.app")
	want := "**Mugis** · 09/12/2026 às 10:40\n" +
		"> Em resposta a **Katchau**: Esse no caso seria o Rocket League\n\n" +
		"beleza, vou pegar\n\n" +
		"![a\\[1\\].png](https://s.app/api/proposal-comment-media/a1)\n" +
		"[clipe.mp4](https://s.app/api/proposal-comment-media/v1)"
	if got != want {
		t.Errorf("comentário:\n%s\n--- esperado ---\n%s", got, want)
	}

	noURL := issueComment(Comment{AuthorName: "Ana", CreatedAt: at, Attachments: c.Attachments}, "")
	if !strings.HasSuffix(noURL, "_2 anexo(s) no card._") || strings.Contains(noURL, "\n\n\n") {
		t.Errorf("sem endereço público os anexos viram um aviso:\n%q", noURL)
	}
}

func TestIssueBodyDeadline(t *testing.T) {
	closed := time.Date(2026, 10, 20, 15, 0, 0, 0, time.UTC)
	reason := CloseDeadline
	got := issueBody(Proposal{ClosedAt: &closed, CloseReason: &reason}, "")
	if !strings.Contains(got, "| Resultado | Prazo da votação encerrado em 20/10/2026 |") {
		t.Errorf("resultado por prazo:\n%s", got)
	}
}
