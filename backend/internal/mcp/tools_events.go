package mcp

import (
	"context"
	"errors"
	"time"
)

const (
	serverEvents = aServer + "/events"
	anEvent      = serverEvents + "/{event_id}"
)

var (
	eventID     = id("event_id", "").must()
	eventParams = []param{
		text("description", "").max(1000), oneOf("duration_minutes", "Padrão 120.", 30, 60, 120, 180, 240), text("game_name", "").max(64),
		oneOf("recurrence", "Padrão none.", "none", "daily", "weekly", "monthly"), text("recurrence_until", "Data com fuso."), integer("recurrence_count", "Quantas vezes, contando a primeira.").min(1),
		list("reminder_offsets", "Avisos, em minutos antes.", schema{"type": "integer", "enum": []any{1440, 60, 30, 15, 10, 5}}).max(2), imageParam("banner_url", "png, jpg ou webp."),
	}
)

var eventTools = []tool{
	{name: "listar_eventos", title: "Listar eventos", desc: "Lista os eventos do servidor e o que a pessoa pode fazer com eles.", params: []param{serverID}, routes: []string{"GET " + serverEvents, "GET " + serverEvents + "/access"}, run: listEvents},
	{name: "criar_evento", title: "Criar evento", desc: "Marca um evento. Na hora, o servidor cria a sala sozinho. Só o dono, ou cargo que ele liberou.", effect: writes,
		params: append([]param{serverID, text("title", "").max(100).must(), text("starts_at", "Com fuso: 2026-12-31T20:00:00-03:00.").must()}, eventParams...),
		routes: []string{"POST " + serverEvents, "POST " + serverEvents + "/banner"}, run: createEvent, shape: one(shapeEvent),
		example: `{"server_id":"7f0c0000-0000-4000-8000-000000000001","title":"Noite de jogos","starts_at":"2026-12-31T20:00:00-03:00","duration_minutes":120}`},
	{name: "editar_evento", title: "Editar evento", desc: "Muda um evento. Só mexe no que você mandar. Mudar o horário apaga as respostas de quem ia.", effect: writes,
		params: append([]param{serverID, eventID, text("title", "").max(100), text("starts_at", "Com fuso.")}, eventParams...),
		routes: []string{"GET " + serverEvents, "PATCH " + anEvent, "POST " + serverEvents + "/banner"}, run: editEvent, shape: one(shapeEvent)},
	{name: "cancelar_evento", title: "Cancelar evento", desc: "Cancela o evento e todas as repetições dele. Não tem volta.", effect: destroys, params: []param{serverID, eventID}, routes: []string{"DELETE " + anEvent}, shape: done},
	{name: "responder_evento", title: "Responder a um evento", desc: "Diz se a pessoa vai ao evento. Sem going, tira a resposta.", effect: writes, params: []param{serverID, eventID, flag("going", "")},
		routes: []string{"PUT " + anEvent + "/rsvp", "DELETE " + anEvent + "/rsvp"}, run: func(ctx context.Context, c *caller, a args) (any, error) {
			if !a.has("going") {
				return c.api(ctx, "DELETE "+anEvent+"/rsvp", a, nil, nil)
			}
			return c.api(ctx, "PUT "+anEvent+"/rsvp", a, nil, a.only("going"))
		}, shape: done},
	{name: "quem_vai_ao_evento", title: "Ver quem vai ao evento", desc: "Lista quem disse que vai.", params: []param{serverID, eventID}, routes: []string{"GET " + anEvent + "/rsvps"}, shape: each(shapeUser)},
}

func shapeEvent(m map[string]any) any {
	return args(m).only("id", "title", "description", "next_start_at", "duration_minutes", "game_name", "recurrence", "recurrence_until", "recurrence_count",
		"voice_channel_id", "text_channel_id", "reminder_offsets", "going_count", "my_rsvp")
}

func listEvents(ctx context.Context, c *caller, a args) (any, error) {
	events, err := c.list(ctx, serverEvents, a, nil)
	if err != nil {
		return nil, err
	}
	access, err := c.get(ctx, serverEvents+"/access", a, nil)
	return map[string]any{"events": each(shapeEvent)(events), "you_can": access}, err
}

// eventBanner sobe a imagem e põe o id dela no corpo.
func eventBanner(ctx context.Context, c *caller, a args, body map[string]any) error {
	delete(body, "banner_url")
	if !a.has("banner_url") {
		return nil
	}
	img, err := c.image(ctx, a.str("banner_url"))
	if err != nil {
		return err
	}
	uploaded, err := c.upload(ctx, "POST "+serverEvents+"/banner", a, nil, img, nil)
	body["banner_id"] = obj(uploaded)["banner_id"]
	return err
}

func createEvent(ctx context.Context, c *caller, a args) (any, error) {
	body := map[string]any(a.without("server_id"))
	if !a.has("recurrence") {
		body["recurrence"] = "none"
	}
	if err := eventBanner(ctx, c, a, body); err != nil {
		return nil, err
	}
	return c.api(ctx, "POST "+serverEvents, a, nil, body)
}

// editEvent relê antes de gravar: a rota troca o evento inteiro. A série recomeça
// da próxima vez, descontando as que já foram.
func editEvent(ctx context.Context, c *caller, a args) (any, error) {
	changes := a.without("server_id", "event_id")
	if len(changes) == 0 {
		return nil, errors.New("nada para mudar: mande pelo menos um campo além dos ids")
	}
	events, err := c.list(ctx, serverEvents, a, nil)
	if err != nil {
		return nil, err
	}
	current, err := byID(events, "id", a.str("event_id"), "esse evento não existe mais neste servidor")
	if err != nil {
		return nil, err
	}
	body := eventBody(current, time.Now())
	for name, value := range changes {
		body[name] = value
	}
	if err := eventBanner(ctx, c, a, body); err != nil {
		return nil, err
	}
	return c.api(ctx, "PATCH "+anEvent, a, nil, body)
}

func eventBody(current map[string]any, now time.Time) map[string]any {
	body := args(current).only("title", "description", "banner_id", "starts_at", "duration_minutes", "game_name", "recurrence", "recurrence_until", "recurrence_count", "reminder_offsets")
	next, err := time.Parse(time.RFC3339, str(current, "next_start_at"))
	// Em andamento, a API exige o horário original; entre uma vez e outra, a próxima.
	if err != nil || !next.After(now) {
		return body
	}
	body["starts_at"] = current["next_start_at"]
	if count := number(current["recurrence_count"]); count > 0 {
		body["recurrence_count"] = max(count-number(current["occurrences_done"]), 1)
	}
	return body
}
