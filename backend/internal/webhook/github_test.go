package webhook

import (
	"encoding/json"
	"net/url"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/richmessage"
)

func fixture(t *testing.T, path string) []byte {
	t.Helper()
	raw, err := os.ReadFile("testdata/" + path)
	if err != nil {
		t.Fatal(err)
	}
	return raw
}

// Cada corpo real (testdata/README.md) vira um embed que passa na validação.
func TestGitHubEventosReais(t *testing.T) {
	cases := []struct{ event, file, title, body string }{
		{"push", "push", "[Codertocat/Hello-World] 1 commit novo em master", "Initial commit"},
		{"push", "push_tag_apagada", "[Codertocat/Hello-World] Tag apagada: simple-tag", ""},
		{"pull_request", "pull_request", "[Codertocat/Hello-World] Pull request fechado: #2 Update the README with new information.", ""},
		{"issues", "issues", "[Codertocat/Hello-World] Issue aberta: #1 Spelling error in the README file", "It looks like you accidently spelled"},
		{"issue_comment", "issue_comment", "[Codertocat/Hello-World] Comentário na issue #1: Spelling error in the README file", "You are totally right"},
		{"release", "release", "[Codertocat/Hello-World] Versão publicada: 0.0.1", ""},
		{"workflow_run", "workflow_run", " passou em master (#163)", ""},
		{"ping", "ping", "[Octocoders/Hello-World] Webhook ligado", ""},
	}
	for _, c := range cases {
		t.Run(c.file, func(t *testing.T) {
			embed, err := githubEmbed(c.event, "application/json", fixture(t, "github/"+c.file+".json"))
			if err != nil || embed == nil {
				t.Fatalf("%v, %v", embed, err)
			}
			if !strings.Contains(embed.Title, c.title) || !strings.Contains(embed.Description, c.body) || embed.URL == "" {
				t.Errorf("embed = %+v", embed)
			}
			if embed.Author == nil || embed.Author.Name == "" || embed.Author.IconURL == "" {
				t.Errorf("autor = %+v", embed.Author)
			}
			raw, _ := json.Marshal([]richmessage.Embed{*embed})
			if _, err := richmessage.ParseEmbeds(raw); err != nil {
				t.Errorf("não passa na validação: %v", err)
			}
		})
	}
}

func TestGitHubFormularioEErros(t *testing.T) {
	form := url.Values{"payload": {string(fixture(t, "github/issues.json"))}}.Encode()
	if embed, err := githubEmbed("issues", "application/x-www-form-urlencoded", []byte(form)); err != nil || embed == nil {
		t.Errorf("formulário: %v, %v", embed, err)
	}
	if embed, err := githubEmbed("star", "application/json", []byte(`{}`)); err != nil || embed != nil {
		t.Errorf("evento que não interessa: %v, %v", embed, err)
	}
	if _, err := githubEmbed("", "application/json", []byte(`{}`)); err == nil {
		t.Error("sem o cabeçalho do GitHub")
	}
	if _, err := githubEmbed("push", "application/json", []byte(`x`)); err == nil {
		t.Error("corpo que não é JSON")
	}
}

func TestGitHubCasos(t *testing.T) {
	const pr = `"pull_request":{"number":7,"title":"Botão","html_url":"https://github.com/a/b/pull/7","body":"texto"`
	cases := []struct{ name, event, body, title string }{
		{"PR aberto", "pull_request", `{"action":"opened",` + pr + `}}`, "Pull request aberto: #7 Botão"},
		{"PR reaberto", "pull_request", `{"action":"reopened",` + pr + `}}`, "Pull request reaberto"},
		{"PR pronto", "pull_request", `{"action":"ready_for_review",` + pr + `}}`, "Pull request pronto para revisão"},
		{"PR aceito", "pull_request", `{"action":"closed",` + pr + `,"merged":true}}`, "Pull request aceito: #7"},
		{"PR etiquetado", "pull_request", `{"action":"labeled",` + pr + `}}`, ""},
		{"issue reaberta", "issues", `{"action":"reopened","issue":{"number":1}}`, "Issue reaberta: #1"},
		{"issue fechada", "issues", `{"action":"closed","issue":{"number":1}}`, "Issue fechada: #1"},
		{"issue editada", "issues", `{"action":"edited"}`, ""},
		{"comentário em PR", "issue_comment", `{"action":"created","issue":{"number":1,"pull_request":{"url":"x"}}}`, "Comentário no pull request #1"},
		{"comentário apagado", "issue_comment", `{"action":"deleted"}`, ""},
		{"comentário no código", "pull_request_review_comment", `{"action":"created",` + pr + `}}`, "Comentário no código do pull request #7"},
		{"comentário no código editado", "pull_request_review_comment", `{"action":"edited"}`, ""},
		{"aprovado", "pull_request_review", `{"action":"submitted","review":{"state":"APPROVED"},` + pr + `}}`, "Pull request aprovado #7"},
		{"revisão vazia", "pull_request_review", `{"action":"submitted","review":{"state":"commented"},` + pr + `}}`, ""},
		{"rascunho de versão", "release", `{"action":"created"}`, ""},
		{"pré-versão", "release", `{"action":"published","release":{"tag_name":"v2","prerelease":true}}`, "Pré-versão publicada: v2"},
		{"workflow falhou", "workflow_run", `{"action":"completed","workflow_run":{"name":"CI","head_branch":"main","run_number":3,"conclusion":"failure"}}`, "CI falhou em main (#3)"},
		{"workflow cancelado", "workflow_run", `{"action":"completed","workflow_run":{"conclusion":"cancelled"}}`, ""},
		{"branch criada", "push", `{"ref":"refs/heads/nova","created":true}`, "Branch criada: nova"},
		{"push sem commit", "push", `{"ref":"refs/heads/nova"}`, ""},
		{"ref estranha", "push", `{"ref":"refs/notes/x"}`, ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			embed, err := githubEmbed(c.event, "application/json", []byte(c.body))
			if err != nil {
				t.Fatal(err)
			}
			if c.title == "" {
				if embed != nil {
					t.Errorf("não devia virar mensagem: %+v", embed)
				}
				return
			}
			if embed == nil || !strings.Contains(embed.Title, c.title) {
				t.Errorf("embed = %+v, quer %q", embed, c.title)
			}
		})
	}
}

func TestGitHubPushGrandeCabeNoEmbed(t *testing.T) {
	commits := strings.Repeat(`{"id":"abcdef1234","message":"`+strings.Repeat("a", 300)+`\n\ncorpo","url":"javascript:alert(1)","author":{"name":"Ana"}},`, 24) + `{"id":"x","message":"fim"}`
	embed, err := githubEmbed("push", "application/json", []byte(`{"ref":"refs/heads/main","forced":true,"commits":[`+commits+`]}`))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(embed.Title, "25 commits novos (push forçado) em main") || strings.Contains(embed.Description, "javascript") {
		t.Errorf("embed = %+v", embed)
	}
	if n := len([]rune(embed.Description)); n > maxText || !strings.HasSuffix(embed.Description, "e mais 15") {
		t.Errorf("descrição com %d letras", n)
	}
}
