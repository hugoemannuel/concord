package proposal

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
)

// IssueCommenter publica um comentário do card na issue dele.
type IssueCommenter interface {
	CommentIssue(ctx context.Context, number int, c Comment) error
}

// CommentToMirror é um comentário que ainda não foi para a issue do card.
type CommentToMirror struct {
	CommentID   string
	IssueNumber int
}

// issueCommentFooter: avisa no GitHub de onde veio o comentário.
const issueCommentFooter = "\n\n<sub>Comentário feito no card da proposta, na Salinha.</sub>"

func (g *GitHubClient) CommentIssue(ctx context.Context, number int, c Comment) error {
	path := fmt.Sprintf("/repos/%s/issues/%d/comments", g.repo, number)
	_, err := g.call(ctx, http.MethodPost, path, map[string]any{
		"body": issueComment(c, g.publicURL) + issueCommentFooter,
	}, http.StatusCreated)
	return err
}

// issueMarkdownText tira do nome do arquivo o que fecha o texto de um link.
var issueMarkdownText = strings.NewReplacer(`[`, `\[`, `]`, `\]`, "\n", " ", "\r", " ")

// issueComment é um comentário do card em markdown: autor e data, a resposta
// (se houver), o texto inteiro e os anexos (imagem aparece; o resto vira link).
func issueComment(c Comment, publicURL string) string {
	out := fmt.Sprintf("**%s** · %s às %s", issueCell(issueText(c.AuthorName)),
		issueDate(c.CreatedAt), c.CreatedAt.In(brt).Format("15:04"))
	// O texto vem logo abaixo do autor; depois da citação, uma linha em branco
	// (senão o markdown o põe dentro dela).
	sep := "\n"
	if c.ReplyTo != nil {
		out += fmt.Sprintf("\n> Em resposta a **%s**: %s",
			issueCell(issueText(c.ReplyTo.AuthorName)), issueText(snippet(c.ReplyTo.Body)))
		sep = "\n\n"
	}
	if body := strings.TrimSpace(issueText(c.Body)); body != "" {
		out += sep + body
	}
	if att := issueAttachments(c.Attachments, publicURL); att != "" {
		out += "\n\n" + att
	}
	return out
}

// issueAttachments: um anexo por linha; sem endereço público o GitHub não
// consegue buscar o arquivo, então só avisa quantos são.
func issueAttachments(list []CommentAttachment, publicURL string) string {
	if len(list) == 0 {
		return ""
	}
	if publicURL == "" {
		return fmt.Sprintf("_%d anexo(s) no card._", len(list))
	}
	lines := make([]string, len(list))
	for i, a := range list {
		link := fmt.Sprintf("[%s](%s%s)", issueMarkdownText.Replace(a.Filename), publicURL, a.URL)
		if a.Kind == "image" {
			link = "!" + link
		}
		lines[i] = link
	}
	return strings.Join(lines, "\n")
}

// mirrorBatch: quantos comentários cada Tick tenta levar para as issues.
const mirrorBatch = 50

// mirrorComments leva para a issue os comentários feitos depois de ela abrir
// (os de antes já foram no corpo), até o limite da API acabar.
func (s *Service) mirrorComments(ctx context.Context) {
	commenter, ok := s.issues.(IssueCommenter)
	if !ok {
		return
	}
	pending, err := s.store.CommentsToMirror(ctx, mirrorBatch)
	if err != nil {
		log.Printf("[proposal] list comments to mirror: %v", err)
		return
	}
	for _, m := range pending {
		if !s.mirrorComment(ctx, commenter, m) {
			return
		}
	}
}

// mirrorComment publica um comentário; false = limite da API (pare a fila).
func (s *Service) mirrorComment(ctx context.Context, commenter IssueCommenter, m CommentToMirror) bool {
	c, err := s.store.GetComment(ctx, m.CommentID)
	if err != nil {
		log.Printf("[proposal] load comment %s to mirror: %v", m.CommentID, err)
		return true
	}
	if err := commenter.CommentIssue(ctx, m.IssueNumber, *c); err != nil {
		if !s.githubFailed(fmt.Sprintf("comment on issue #%d", m.IssueNumber), err) {
			return false
		}
		if !issueRefusesComments(err) {
			return true
		}
	}
	s.markMirrored(ctx, []string{c.ID})
	return true
}

// issueRefusesComments: a issue sumiu, foi trancada ou recusa o texto; tentar
// de novo todo minuto não adianta.
func issueRefusesComments(err error) bool {
	var se *statusError
	if !errors.As(err, &se) {
		return false
	}
	switch se.status {
	case http.StatusForbidden, http.StatusNotFound, http.StatusGone, http.StatusUnprocessableEntity:
		return true
	}
	return false
}

func (s *Service) markMirrored(ctx context.Context, ids []string) {
	if len(ids) == 0 {
		return
	}
	if err := s.store.SetCommentsMirrored(ctx, ids); err != nil {
		log.Printf("[proposal] mark comments mirrored: %v", err)
	}
}
