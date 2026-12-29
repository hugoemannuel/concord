package readybot

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"reflect"
	"slices"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botrules"
)

// fake é o servidor de mentira: anota o que foi pedido e falha onde o teste manda.
type fake struct {
	official Official
	botID    string
	finished bool
	log      []string
	fail     string
}

func (f *fake) did(step string) error {
	if f.fail == step {
		return errors.New("falhou")
	}
	f.log = append(f.log, step)
	return nil
}

func (f *fake) Official(context.Context) (Official, error) { return f.official, f.did("oficial") }
func (f *fake) State(context.Context, string) (string, bool, error) {
	return f.botID, f.finished, nil
}
func (f *fake) Started(_ context.Context, key, botID string) error {
	f.botID = botID
	return f.did("anota " + key)
}
func (f *fake) Finished(context.Context, string) error {
	f.finished = true
	return f.did("pronto")
}
func (f *fake) Create(_ context.Context, ownerID string, in botapp.Create) (botapp.Bot, string, error) {
	return botapp.Bot{PublicBot: botapp.PublicBot{ID: "b1", Name: in.Name}}, "token", f.did("cria " + in.Name + " de " + ownerID)
}
func (f *fake) Self(_ context.Context, id string) (botapp.Bot, error) {
	if id == "apagado" {
		return botapp.Bot{}, botapp.ErrNotFound
	}
	return botapp.Bot{PublicBot: botapp.PublicBot{ID: id}}, nil
}
func (f *fake) Update(_ context.Context, bot botapp.Bot, p botapp.Patch) (botapp.Bot, error) {
	bot.Visibility = *p.Visibility
	return bot, f.did("ficha")
}
func (f *fake) SetImage(_ context.Context, bot botapp.Bot, _ botapp.ImageKind, url *string) (botapp.Bot, *string, error) {
	return bot, nil, f.did("foto " + *url)
}
func (f *fake) Save(_ context.Context, botID string, _ json.RawMessage) ([]botrules.Rule, error) {
	return nil, f.did("regras de " + botID)
}
func (f *fake) Publish(_ context.Context, bot botapp.Bot) (botapp.Bot, error) {
	return bot, f.did("vitrine " + bot.Visibility)
}
func (f *fake) Install(_ context.Context, serverID, actorID, botID string, _ botapp.Install) (*botapp.Installed, error) {
	return nil, f.did("põe " + botID + " em " + serverID + " por " + actorID)
}

func (f *fake) ensure() string {
	f.log = nil
	NewService(Deps{Store: f, Bots: f, Rules: f, Listings: f, Installer: f}).Ensure(context.Background())
	return strings.Join(f.log, "; ")
}

const rest = "ficha; foto /api/bot-media/ticket; regras de b1; põe b1 em s por dona; vitrine public; pronto"

func TestCriaUmaVezSo(t *testing.T) {
	f := &fake{official: Official{ServerID: "s", OwnerID: "dona"}}
	if got := f.ensure(); got != "oficial; cria Ticket de dona; anota ticket; "+rest {
		t.Errorf("primeiro boot: %s", got)
	}
	if got := f.ensure(); got != "oficial" {
		t.Errorf("segundo boot: %s", got)
	}
}

func TestSemServidorOficialNaoCria(t *testing.T) {
	if got := (&fake{}).ensure(); got != "oficial" {
		t.Errorf("= %s", got)
	}
	if got := (&fake{fail: "oficial", official: Official{ServerID: "s"}}).ensure(); got != "" {
		t.Errorf("banco fora: %s", got)
	}
}

// O que falhou continua no próximo boot, sem criar outro bot.
func TestContinuaDeOndeParou(t *testing.T) {
	for _, step := range []string{"ficha", "foto /api/bot-media/ticket", "regras de b1", "põe b1 em s por dona", "vitrine public"} {
		f := &fake{official: Official{ServerID: "s", OwnerID: "dona"}, fail: step}
		if f.ensure(); f.finished || f.botID != "b1" {
			t.Errorf("%s: pronto=%v bot=%q", step, f.finished, f.botID)
		}
		f.fail = ""
		if got := f.ensure(); got != "oficial; "+rest || !f.finished {
			t.Errorf("depois de %s: %s", step, got)
		}
	}
	f := &fake{official: Official{ServerID: "s", OwnerID: "dona"}, fail: "cria Ticket de dona"}
	if f.ensure(); f.botID != "" {
		t.Error("anotou um bot que não nasceu")
	}
	f = &fake{official: Official{ServerID: "s", OwnerID: "dona"}, botID: "apagado"}
	if got := f.ensure(); !strings.Contains(got, "cria Ticket") {
		t.Errorf("o apagado antes de ficar pronto: %s", got)
	}
}

// O bot pronto e o modelo do editor são o mesmo: as regras não se separam com o tempo.
func TestRegrasIguaisAoModeloDoEditor(t *testing.T) {
	raw, err := os.ReadFile("../botrules/testdata/modelos.json")
	if err != nil {
		t.Fatal(err)
	}
	models, err := botrules.Parse(raw)
	if err != nil {
		t.Fatal(err)
	}
	report, err := botrules.Validate(ticketRules, false)
	if err != nil || !report.Valid || len(report.Warnings) > 0 {
		t.Fatalf("= %+v, %v", report, err)
	}
	ready, _ := botrules.Parse(ticketRules)
	first := slices.IndexFunc(models, func(r botrules.Rule) bool { return r.Name == ready[0].Name })
	if first < 0 || first+len(ready) > len(models) {
		t.Fatal("o modelo de ticket não está no editor")
	}
	if got, want := sameButtons(ready), sameButtons(models[first:first+len(ready)]); !reflect.DeepEqual(got, want) {
		t.Errorf("bot pronto:\n%+v\nmodelo:\n%+v", got, want)
	}
}

// sameButtons troca o custom_id de cada botão pela ordem em que aparece.
func sameButtons(rules []botrules.Rule) []botrules.Rule {
	order := map[string]string{}
	rename := func(id string) string {
		if id != "" && order[id] == "" {
			order[id] = string(rune('a' + len(order)))
		}
		return order[id]
	}
	for i := range rules {
		rules[i].Trigger.CustomID = rename(rules[i].Trigger.CustomID)
		for _, a := range rules[i].Actions {
			for _, row := range a.Components {
				for c := range row.Components {
					row.Components[c].CustomID = rename(row.Components[c].CustomID)
				}
			}
		}
	}
	return rules
}
