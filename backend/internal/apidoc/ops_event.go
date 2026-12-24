package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/event"
)

var eventBody = []field{
	text("title", "").max(event.MaxTitleRunes).must(), text("description", "").max(event.MaxDescriptionRunes),
	text("starts_at", "Precisa estar no futuro.").with("format", "date-time").must(),
	integer("duration_minutes", "Padrão 120.").with("enum", event.AllowedDurations),
	oneOf("recurrence", "none não repete.", event.RecNone, event.RecDaily, event.RecWeekly, event.RecMonthly).must(),
	text("recurrence_until", "Repete até esta data. Não vale com none.").with("format", "date-time"),
	integer("recurrence_count", "Quantas vezes acontece. Não vale com none.").min(1),
	list("reminder_offsets", "Minutos antes para avisar, além do aviso na hora. Padrão [10, 5]; [] avisa só na hora.", object{"type": "integer", "enum": event.AllowedOffsets}).max(event.MaxOffsets),
	text("banner_id", "O da imagem enviada em /events/banner."), text("game_name", "O jogo do evento.").max(event.MaxGameRunes),
}

var eventOps = map[string]op{
	"GET /api/servers/:id/events":                {answer: []event.Event{}, note: "Só os que não terminaram, do mais próximo ao mais distante."},
	"GET /api/servers/:id/events/access":         {answer: event.AccessView{}, note: "O dono do servidor escolhe no app o que cada cargo pode; Administrador não basta."},
	"GET /api/servers/:id/events/:eventId/rsvps": {answer: []event.Going{}, note: "Só quem respondeu que vai, na próxima data do evento."},
	"POST /api/servers/:id/events":               {body: eventBody, answer: event.Event{}, status: http.StatusCreated, note: "Só o dono do servidor ou um cargo que ele deixou criar eventos."},
	"PATCH /api/servers/:id/events/:eventId": {body: eventBody, answer: event.Event{},
		note: "Mande o evento inteiro: campo que não veio volta ao padrão, e sem banner_id a imagem sai. Num evento que se repete, a contagem recomeça em starts_at. Com o evento em andamento só mudam title, description e banner_id; mande os outros iguais. Só o dono do servidor ou um cargo que ele deixou editar eventos."},
	"DELETE /api/servers/:id/events/:eventId": {note: "Só o dono do servidor ou um cargo que ele deixou excluir eventos."},
	"POST /api/servers/:id/events/banner": {file: []field{file("file", "PNG, JPEG ou WebP, até 10 MB.").must()}, fields: []field{text("banner_id", "").must()}, status: http.StatusCreated,
		note: "Mande o banner_id ao criar ou mudar o evento. Pede poder criar ou editar eventos."},
	"PUT /api/servers/:id/events/:eventId/rsvp":    {body: []field{flag("going", "true: vou; false: não vou.").must()}, note: "Vale para a próxima data do evento."},
	"DELETE /api/servers/:id/events/:eventId/rsvp": {},
}
