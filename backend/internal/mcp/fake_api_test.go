package mcp

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/apicredential"
)

// fakeAPI responde o que o caso disser e anota cada pedido que a ferramenta fez.
// Nos casos, "#1" é um id; por dentro vira um UUID de verdade.
type fakeAPI struct {
	answers map[string]string // "GET /api/x" -> JSON, ou "403 {...}"
	log     []string
}

var (
	shortID = regexp.MustCompile(`#(\d)`)
	longID  = regexp.MustCompile(`00000000-0000-4000-8000-00000000000(\d)`)
)

func expand(s string) string {
	return shortID.ReplaceAllString(s, "00000000-0000-4000-8000-00000000000$1")
}
func shrink(s string) string { return longID.ReplaceAllString(s, "#$1") }

const pixelURL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

func (f *fakeAPI) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	key := shrink(r.Method + " " + r.URL.Path)
	line := key
	if r.URL.RawQuery != "" {
		line += "?" + shrink(r.URL.RawQuery)
	}
	f.log = append(f.log, strings.TrimSpace(line+" "+bodyOf(r)))
	answer, ok := f.answers[key]
	if !ok {
		answer = `{"ok":true}`
	}
	status := http.StatusOK
	if code, rest, found := strings.Cut(answer, " "); found && len(code) == 3 {
		_, _ = fmt.Sscan(code, &status)
		answer = rest
	}
	if strings.HasPrefix(answer, "arquivo ") {
		_, rest, _ := strings.Cut(answer, " ")
		kind, content, _ := strings.Cut(rest, "|")
		w.Header().Set("Content-Type", kind)
		answer = content
	}
	w.WriteHeader(status)
	_, _ = io.WriteString(w, expand(answer))
}

func bodyOf(r *http.Request) string {
	if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/") {
		if err := r.ParseMultipartForm(1 << 20); err != nil {
			return err.Error()
		}
		file := r.MultipartForm.File["file"][0]
		return fmt.Sprintf("[%s %s %v]", file.Filename, file.Header.Get("Content-Type"), r.MultipartForm.Value)
	}
	raw, _ := io.ReadAll(r.Body)
	if string(raw) == "{}" {
		return ""
	}
	return shrink(string(raw))
}

// use roda uma ferramenta contra a API de mentira.
func (f *fakeAPI) use(t *testing.T, name, arguments string) (string, bool) {
	t.Helper()
	all := allTools()
	i := slices.IndexFunc(all, func(tl tool) bool { return tl.name == name })
	if i < 0 {
		t.Fatalf("não existe a ferramenta %s", name)
	}
	var raw map[string]any
	if err := json.Unmarshal([]byte(expand(arguments)), &raw); err != nil {
		t.Fatalf("%s: %v", name, err)
	}
	cred := apicredential.Credential{ID: "c", UserID: expand("#9")}
	c := &caller{
		engine: f, images: noImages{}, base: "https://app.ex.com", cred: cred, turns: newTurns(), origin: httptest.NewRequest("POST", "/mcp", nil), routes: all[i].routes,
		current: func(context.Context) (credentialOf, error) { return cred, nil }, sleep: func(context.Context, time.Duration) error { return nil },
	}
	out := func() content {
		a, err := all[i].decode(raw)
		if err != nil {
			return failure(err.Error())
		}
		return all[i].perform(t.Context(), c, a)
	}()
	text, _ := out.blocks[0]["text"].(string)
	if len(out.blocks) > 1 {
		text += fmt.Sprint(" [", out.blocks[1]["mimeType"], "]")
	}
	return shrink(text), out.isError
}

// toolCase: a ferramenta, o que a API responde, os pedidos esperados (na ordem,
// sem os GET, que só leem) e o que a IA lê.
type toolCase struct {
	name, tool, args string
	answers          map[string]string
	writes           []string
	says             []string
	fails            bool
}

func runCases(t *testing.T, cases []toolCase) {
	t.Helper()
	for _, tc := range cases {
		label := tc.tool
		if tc.name != "" {
			label += ": " + tc.name
		}
		t.Run(label, func(t *testing.T) {
			api := &fakeAPI{answers: tc.answers}
			text, failed := api.use(t, tc.tool, tc.args)
			if failed != tc.fails {
				t.Errorf("erro = %v: %s", failed, text)
			}
			var writes []string
			for _, line := range api.log {
				if !strings.HasPrefix(line, "GET ") {
					writes = append(writes, line)
				}
			}
			if !slices.Equal(writes, tc.writes) {
				t.Errorf("pedidos:\n  %s\nquer:\n  %s", strings.Join(writes, "\n  "), strings.Join(tc.writes, "\n  "))
			}
			for _, want := range tc.says {
				if !strings.Contains(text, want) {
					t.Errorf("falta %q em %s", want, text)
				}
			}
		})
	}
}

func dataURL(kind string, raw []byte) string {
	return "data:" + kind + ";base64," + base64.StdEncoding.EncodeToString(raw)
}
