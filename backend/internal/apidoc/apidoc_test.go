package apidoc

import (
	"bytes"
	"encoding/json"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/apiaccess"
)

const published = "../../../site/dev/openapi.json"

func TestReferenciaPublicadaEstaEmDia(t *testing.T) {
	want, err := JSON()
	if err != nil {
		t.Fatal(err)
	}
	got, err := os.ReadFile(published)
	if err != nil {
		t.Fatal(err)
	}
	// O checkout do Windows é CRLF.
	if !bytes.Equal(bytes.ReplaceAll(got, []byte("\r\n"), []byte("\n")), want) {
		t.Fatal("site/dev/openapi.json está velho: em backend/, rode go run ./cmd openapi > ../site/dev/openapi.json e, na raiz, node scripts/dev-docs.mjs")
	}
}

// Rota nova na tabela sem ficha aqui sairia sem corpo e sem resposta.
func TestTodaRotaTemFicha(t *testing.T) {
	known, used := ops(), map[string]bool{}
	routes := map[string]string{}
	for _, r := range apiaccess.Routes() {
		routes[r.Method+" "+r.Path] = r.Method
		if area(r.Path) == "" {
			t.Errorf("%s sem área: ponha o começo do caminho em areas", r.Path)
		}
	}
	for _, r := range openRoutes {
		routes[r.method+" "+r.path] = r.method
	}
	for key, method := range routes {
		o, ok := known[key]
		used[key] = true
		if !ok {
			t.Errorf("falta a ficha de %s (ops_*.go)", key)
			continue
		}
		if method == "GET" && (len(o.body) > 0 || o.bodyIs != nil) {
			t.Errorf("%s é GET e tem corpo", key)
		}
		if method == "GET" && o.answer == nil && len(o.fields) == 0 {
			t.Errorf("%s não diz o que devolve", key)
		}
	}
	for key := range known {
		if !used[key] {
			t.Errorf("a ficha de %s não tem rota", key)
		}
	}
	total := 0
	for _, table := range tables {
		total += len(table)
	}
	if total != len(known) {
		t.Errorf("há rota em mais de uma área: %d fichas, %d rotas", total, len(known))
	}
}

func TestReferenciasInternasExistem(t *testing.T) {
	raw, err := JSON()
	if err != nil {
		t.Fatal(err)
	}
	var doc struct {
		Components struct {
			Schemas map[string]any `json:"schemas"`
		} `json:"components"`
	}
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	for _, piece := range strings.Split(string(raw), `"$ref": "#/components/schemas/`)[1:] {
		name, _, _ := strings.Cut(piece, `"`)
		if doc.Components.Schemas[name] == nil {
			t.Errorf("esquema %s não existe", name)
		}
	}
}

func TestQuemPodeSaiDaTabela(t *testing.T) {
	paths := document()["paths"].(object)
	send := paths["/api/channels/{channelId}/messages"].(object)["post"].(object)
	if len(send["security"].([]any)) != 2 || !strings.Contains(send["description"].(string), "5 mensagens a cada 5 segundos") {
		t.Errorf("mandar mensagem = %v / %v", send["security"], send["description"])
	}
	forward := paths["/api/channels/{channelId}/messages/{messageId}/forward"].(object)["post"].(object)
	person := forward["security"].([]any)[1].(object)["pessoa"].([]string)
	if strings.Join(person, ",") != "mensagens.enviar,mensagens.ler" {
		t.Errorf("encaminhar pede %v", person)
	}
	if hook := paths["/api/webhooks/{id}/{token}"].(object)["post"].(object); len(hook["security"].([]any)) != 0 {
		t.Error("o webhook não pede login")
	}
}
