package webhook

import (
	"cmp"
	"encoding/json"
	"fmt"
	"net/url"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/richmessage"
)

// Eventos do GitHub em embeds. Só entram os que contam uma novidade para o canal;
// os outros (etiqueta, estrela, rascunho...) dão nil.

const (
	colorNeutral = 0x57606A
	colorGood    = 0x2DA44E
	colorBad     = 0xCF222E
	colorMerged  = 0x8250DF

	maxCommits     = 10
	maxCommitTitle = 72
	// maxBody: o texto de um PR, issue ou comentário entra só o começo.
	maxBody = 700
	maxText = 4096
)

type githubUser struct {
	Login     string `json:"login"`
	HTMLURL   string `json:"html_url"`
	AvatarURL string `json:"avatar_url"`
}

type githubThread struct {
	Number  int    `json:"number"`
	Title   string `json:"title"`
	HTMLURL string `json:"html_url"`
	Body    string `json:"body"`
	Merged  bool   `json:"merged"`
	// PullRequest: presente quando o comentário de "issue" é num pull request.
	PullRequest *struct{} `json:"pull_request"`
}

type githubNote struct {
	HTMLURL string `json:"html_url"`
	Body    string `json:"body"`
	State   string `json:"state"`
}

type githubCommit struct {
	ID      string `json:"id"`
	Message string `json:"message"`
	URL     string `json:"url"`
	Author  struct {
		Name     string `json:"name"`
		Username string `json:"username"`
	} `json:"author"`
}

type githubEvent struct {
	Action     string `json:"action"`
	Ref        string `json:"ref"`
	Compare    string `json:"compare"`
	Created    bool   `json:"created"`
	Deleted    bool   `json:"deleted"`
	Forced     bool   `json:"forced"`
	Repository struct {
		FullName string `json:"full_name"`
		HTMLURL  string `json:"html_url"`
	} `json:"repository"`
	Sender      githubUser     `json:"sender"`
	Commits     []githubCommit `json:"commits"`
	PullRequest githubThread   `json:"pull_request"`
	Issue       githubThread   `json:"issue"`
	Comment     githubNote     `json:"comment"`
	Review      githubNote     `json:"review"`
	Release     struct {
		TagName    string `json:"tag_name"`
		Name       string `json:"name"`
		HTMLURL    string `json:"html_url"`
		Body       string `json:"body"`
		Prerelease bool   `json:"prerelease"`
	} `json:"release"`
	WorkflowRun struct {
		Name       string `json:"name"`
		HeadBranch string `json:"head_branch"`
		RunNumber  int    `json:"run_number"`
		Conclusion string `json:"conclusion"`
		HTMLURL    string `json:"html_url"`
	} `json:"workflow_run"`
	Workflow struct {
		Name string `json:"name"`
	} `json:"workflow"`
}

// githubEvents: X-GitHub-Event -> o embed (nil = nada a contar).
var githubEvents = map[string]func(githubEvent) *richmessage.Embed{
	"ping":                        pingEmbed,
	"push":                        pushEmbed,
	"pull_request":                pullRequestEmbed,
	"issues":                      issueEmbed,
	"issue_comment":               issueCommentEmbed,
	"pull_request_review":         reviewEmbed,
	"pull_request_review_comment": reviewCommentEmbed,
	"release":                     releaseEmbed,
	"workflow_run":                workflowEmbed,
}

// githubEmbed lê o corpo (JSON, ou o formulário com "payload") e monta o embed.
func githubEmbed(event, contentType string, raw []byte) (*richmessage.Embed, error) {
	if event == "" {
		return nil, richmessage.Invalid("X-GitHub-Event", "falta o cabeçalho: este endereço é só para o webhook do GitHub")
	}
	if contentType == "application/x-www-form-urlencoded" {
		form, _ := url.ParseQuery(string(raw))
		raw = []byte(form.Get("payload"))
	}
	build, known := githubEvents[event]
	if !known {
		return nil, nil
	}
	var e githubEvent
	if err := json.Unmarshal(raw, &e); err != nil {
		return nil, richmessage.Invalid("corpo", "não é um evento do GitHub em JSON")
	}
	embed := build(e)
	if embed == nil {
		return nil, nil
	}
	embed.Title = clip(embed.Title, 256)
	embed.Author = senderAuthor(e.Sender)
	return embed, nil
}

func senderAuthor(u githubUser) *richmessage.Author {
	if u.Login == "" {
		return nil
	}
	return &richmessage.Author{Name: clip(u.Login, 256), URL: webURL(u.HTMLURL), IconURL: webURL(u.AvatarURL)}
}

// webURL: o endereço, se for http(s): o corpo vem de quem tem o link do webhook.
func webURL(raw string) string {
	if richmessage.IsWebURL(raw) {
		return raw
	}
	return ""
}

func (e githubEvent) embed(color int, link, body, title string, args ...any) *richmessage.Embed {
	return &richmessage.Embed{
		Title: fmt.Sprintf("[%s] ", e.Repository.FullName) + fmt.Sprintf(title, args...),
		URL:   webURL(link), Description: clip(strings.TrimSpace(body), maxText), Color: &color,
	}
}

func pingEmbed(e githubEvent) *richmessage.Embed {
	return e.embed(colorGood, e.Repository.HTMLURL, "", "Webhook ligado")
}

func pushEmbed(e githubEvent) *richmessage.Embed {
	branch, isBranch := strings.CutPrefix(e.Ref, "refs/heads/")
	tag, isTag := strings.CutPrefix(e.Ref, "refs/tags/")
	kind, name := "Branch", branch
	if isTag {
		kind, name = "Tag", tag
	}
	switch {
	case !isBranch && !isTag:
		return nil
	case e.Deleted:
		return e.embed(colorBad, e.Repository.HTMLURL, "", "%s apagada: %s", kind, name)
	case len(e.Commits) > 0:
		return e.embed(colorNeutral, e.Compare, commitLines(e.Commits), "%s em %s", commitCount(len(e.Commits), e.Forced), name)
	case e.Created:
		return e.embed(colorGood, e.Compare, "", "%s criada: %s", kind, name)
	}
	return nil
}

func commitCount(n int, forced bool) string {
	text := fmt.Sprintf("%d commits novos", n)
	if n == 1 {
		text = "1 commit novo"
	}
	if forced {
		text += " (push forçado)"
	}
	return text
}

func commitLines(commits []githubCommit) string {
	var lines []string
	for _, c := range commits[:min(len(commits), maxCommits)] {
		title, _, _ := strings.Cut(c.Message, "\n")
		line := fmt.Sprintf("`%.7s` %s", c.ID, clip(title, maxCommitTitle))
		if link := webURL(c.URL); link != "" {
			line = fmt.Sprintf("[`%.7s`](%s) %s", c.ID, link, clip(title, maxCommitTitle))
		}
		if who := cmp.Or(c.Author.Username, c.Author.Name); who != "" {
			line += " (" + who + ")"
		}
		lines = append(lines, line)
	}
	if rest := len(commits) - maxCommits; rest > 0 {
		lines = append(lines, fmt.Sprintf("e mais %d", rest))
	}
	return strings.Join(lines, "\n")
}

func pullRequestEmbed(e githubEvent) *richmessage.Embed {
	pr := e.PullRequest
	switch {
	case e.Action == "opened":
		return e.embed(colorGood, pr.HTMLURL, excerpt(pr.Body), "Pull request aberto: #%d %s", pr.Number, pr.Title)
	case e.Action == "reopened":
		return e.embed(colorGood, pr.HTMLURL, "", "Pull request reaberto: #%d %s", pr.Number, pr.Title)
	case e.Action == "ready_for_review":
		return e.embed(colorGood, pr.HTMLURL, "", "Pull request pronto para revisão: #%d %s", pr.Number, pr.Title)
	case e.Action == "closed" && pr.Merged:
		return e.embed(colorMerged, pr.HTMLURL, "", "Pull request aceito: #%d %s", pr.Number, pr.Title)
	case e.Action == "closed":
		return e.embed(colorBad, pr.HTMLURL, "", "Pull request fechado: #%d %s", pr.Number, pr.Title)
	}
	return nil
}

func issueEmbed(e githubEvent) *richmessage.Embed {
	issue := e.Issue
	switch e.Action {
	case "opened":
		return e.embed(colorGood, issue.HTMLURL, excerpt(issue.Body), "Issue aberta: #%d %s", issue.Number, issue.Title)
	case "reopened":
		return e.embed(colorGood, issue.HTMLURL, "", "Issue reaberta: #%d %s", issue.Number, issue.Title)
	case "closed":
		return e.embed(colorMerged, issue.HTMLURL, "", "Issue fechada: #%d %s", issue.Number, issue.Title)
	}
	return nil
}

func issueCommentEmbed(e githubEvent) *richmessage.Embed {
	if e.Action != "created" {
		return nil
	}
	where := "na issue"
	if e.Issue.PullRequest != nil {
		where = "no pull request"
	}
	return e.embed(colorNeutral, e.Comment.HTMLURL, excerpt(e.Comment.Body), "Comentário %s #%d: %s", where, e.Issue.Number, e.Issue.Title)
}

func reviewCommentEmbed(e githubEvent) *richmessage.Embed {
	if e.Action != "created" {
		return nil
	}
	return e.embed(colorNeutral, e.Comment.HTMLURL, excerpt(e.Comment.Body), "Comentário no código do pull request #%d: %s", e.PullRequest.Number, e.PullRequest.Title)
}

// reviewStates: o título e a cor de cada resultado de revisão.
var reviewStates = map[string]struct {
	title string
	color int
}{
	"approved":          {"Pull request aprovado", colorGood},
	"changes_requested": {"Mudanças pedidas no pull request", colorBad},
	"commented":         {"Revisão no pull request", colorNeutral},
}

func reviewEmbed(e githubEvent) *richmessage.Embed {
	state, known := reviewStates[strings.ToLower(e.Review.State)]
	// Uma revisão "commented" sem texto é só o invólucro dos comentários no código,
	// que já chegam cada um no seu evento.
	if e.Action != "submitted" || !known || (state.color == colorNeutral && strings.TrimSpace(e.Review.Body) == "") {
		return nil
	}
	return e.embed(state.color, e.Review.HTMLURL, excerpt(e.Review.Body), "%s #%d: %s", state.title, e.PullRequest.Number, e.PullRequest.Title)
}

func releaseEmbed(e githubEvent) *richmessage.Embed {
	if e.Action != "published" {
		return nil
	}
	kind := "Versão publicada"
	if e.Release.Prerelease {
		kind = "Pré-versão publicada"
	}
	return e.embed(colorGood, e.Release.HTMLURL, excerpt(e.Release.Body), "%s: %s", kind, cmp.Or(e.Release.Name, e.Release.TagName))
}

// workflowResults: a conclusão do workflow em português; as outras (cancelado,
// pulado) não viram mensagem.
var workflowResults = map[string]struct {
	text  string
	color int
}{
	"success":         {"passou", colorGood},
	"failure":         {"falhou", colorBad},
	"timed_out":       {"passou do tempo", colorBad},
	"startup_failure": {"não conseguiu começar", colorBad},
	"action_required": {"espera uma ação", colorNeutral},
}

func workflowEmbed(e githubEvent) *richmessage.Embed {
	run := e.WorkflowRun
	result, known := workflowResults[run.Conclusion]
	if e.Action != "completed" || !known {
		return nil
	}
	name := cmp.Or(run.Name, e.Workflow.Name, "Workflow")
	return e.embed(result.color, run.HTMLURL, "", "%s %s em %s (#%d)", name, result.text, run.HeadBranch, run.RunNumber)
}

func excerpt(body string) string { return clip(strings.TrimSpace(body), maxBody) }

// clip corta o texto em max letras, com reticências. O NUL sai (o Postgres não o
// guarda).
func clip(s string, max int) string {
	s = strings.ReplaceAll(s, "\x00", "")
	if utf8.RuneCountInString(s) <= max {
		return s
	}
	return string([]rune(s)[:max-1]) + "…"
}
