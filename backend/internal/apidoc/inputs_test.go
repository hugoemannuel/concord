package apidoc

import (
	"testing"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/castigo"
	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/webhook"
)

// Onde o handler lê num tipo exportado, todo campo da ficha existe nele: renomear o
// campo no código e esquecer a ficha reprova aqui.
func TestCamposDoCorpoExistemNoCodigo(t *testing.T) {
	inputs := map[string]any{
		"POST /api/bots":                                        botapp.Create{},
		"PATCH /api/bots/:botId":                                botapp.Patch{},
		"PATCH /api/bots/@me":                                   botapp.Patch{},
		"PUT /api/servers/:id/bots/:botId":                      botapp.Install{},
		"PATCH /api/webhooks/:id":                               webhook.Change{},
		"POST /api/channels/:channelId/polls":                   message.CreatePollInput{},
		"POST /api/conversations/:id/polls":                     message.CreatePollInput{},
		"POST /api/interactions/:id/:token/callback":            interaction.Callback{},
		"POST /api/interactions/:id/:token/messages":            interaction.Data{},
		"PATCH /api/interactions/:id/:token/messages/@original": interaction.Data{},
		"POST /api/servers/:id/roles":                           role.Input{},
		"PATCH /api/servers/:id/roles/:roleId":                  role.Input{},
		"POST /api/servers/:id/castigos":                        castigo.Request{},
	}
	known := ops()
	for route, input := range inputs {
		if len(known[route].body) == 0 {
			t.Errorf("%s sem corpo na ficha", route)
		}
		types := newTypes()
		types.of(input)
		accepted := object{}
		for _, schema := range types.named {
			if properties, ok := schema.(object)["properties"].(object); ok {
				for name := range properties {
					accepted[name] = true
				}
			}
		}
		for _, f := range known[route].body {
			if accepted[f.name] == nil {
				t.Errorf("%s: a ficha tem %q, que o código não lê", route, f.name)
			}
		}
	}
}
