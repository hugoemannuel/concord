package proposal

import (
	"fmt"
	"regexp"
	"strings"
	"time"
)

// issueMaxComments: quantos comentários vão no corpo da issue (cada um tem até
// MaxCommentLen caracteres e o corpo aceita 65536). Os outros seguem como
// comentários da issue (mirrorComments).
const issueMaxComments = 25

// brt: as datas da issue saem no horário de Brasília (sem horário de verão).
var brt = time.FixedZone("BRT", -3*60*60)

var issueMention = regexp.MustCompile(`@([A-Za-z0-9_-])`)

// issueText deixa o texto vindo do app seguro para a issue: o @ ganha um
// caractere invisível (não notifica quem tem o mesmo login no GitHub).
func issueText(s string) string {
	return issueMention.ReplaceAllString(s, "@\u200b$1")
}

func issueDate(t time.Time) string { return t.In(brt).Format("02/01/2006") }

// issueCell tira o que quebra uma célula de tabela markdown.
func issueCell(s string) string {
	return strings.NewReplacer("|", `\|`, "\n", " ", "\r", " ").Replace(strings.TrimSpace(s))
}

// issueResult: como a votação acabou (prazo ou movida pelo time tech).
func issueResult(p Proposal) string {
	when := ""
	if p.ClosedAt != nil {
		when = " em " + issueDate(*p.ClosedAt)
	}
	if p.CloseReason != nil && *p.CloseReason == CloseManual {
		if p.ClosedByName != nil && *p.ClosedByName != "" {
			return "Movida pelo time (" + issueCell(issueText(*p.ClosedByName)) + ")" + when
		}
		return "Movida pelo time" + when
	}
	return "Prazo da votação encerrado" + when
}

// issueBodyComments: os comentários que cabem no corpo da issue.
func issueBodyComments(comments []Comment) []Comment {
	if len(comments) > issueMaxComments {
		return comments[:issueMaxComments]
	}
	return comments
}

func issueDiscussion(comments []Comment, publicURL string) string {
	if len(comments) == 0 {
		return ""
	}
	var b strings.Builder
	fmt.Fprintf(&b, "\n\n## Discussão no card (%d)", len(comments))
	for _, c := range issueBodyComments(comments) {
		b.WriteString("\n\n" + issueComment(c, publicURL))
	}
	if rest := len(comments) - issueMaxComments; rest > 0 {
		fmt.Fprintf(&b, "\n\n_Os outros %d comentários seguem abaixo, como comentários da issue._", rest)
	}
	return b.String()
}

// issueBody é o corpo da issue: descrição e imagens do card, um resumo (autor,
// datas, votação, como acabou) e a discussão dos comentários.
func issueBody(p Proposal, publicURL string) string {
	desc := strings.TrimSpace(issueText(p.Description))
	if desc == "" {
		desc = "_Sem descrição._"
	}
	var b strings.Builder
	b.WriteString(desc)
	if publicURL != "" {
		for i, img := range p.Images {
			fmt.Fprintf(&b, "\n\n![Imagem %d](%s%s)", i+1, publicURL, img.URL)
		}
	}

	votes := fmt.Sprintf("%d sim, %d não", p.YesVotes, p.NoVotes)
	if total := p.YesVotes + p.NoVotes; total > 0 {
		votes += fmt.Sprintf(" (%d%% a favor)", p.YesVotes*100/total)
	}
	b.WriteString("\n\n## Sobre a proposta\n\n| | |\n|---|---|\n")
	fmt.Fprintf(&b, "| Autor | %s |\n", issueCell(issueText(p.AuthorName)))
	fmt.Fprintf(&b, "| Aberta em | %s |\n", issueDate(p.CreatedAt))
	fmt.Fprintf(&b, "| Votação | %s |\n", votes)
	fmt.Fprintf(&b, "| Resultado | %s |\n", issueResult(p))
	fmt.Fprintf(&b, "| Comentários | %d |", p.CommentCount)
	if p.EditedAt != nil {
		fmt.Fprintf(&b, "\n| Editada em | %s |", issueDate(*p.EditedAt))
	}

	b.WriteString(issueDiscussion(p.Comments, publicURL))
	b.WriteString("\n\n---\nCriada automaticamente a partir de uma proposta da comunidade.")
	return b.String()
}
