package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"
)

const (
	exactName = "username é o @ com as mesmas maiúsculas e minúsculas."
	// shortUser: as listas de pessoas só leem parte da conta.
	shortUser = "De cada pessoa vêm só id, nome, @, foto, estilo do nome, faixa, moldura, nota e datas; os outros campos vêm vazios. Para o resto, use /api/users/{id}/profile."
)

var friendOps = map[string]op{
	"GET /api/friends":         {answer: []user.User{}, note: shortUser},
	"GET /api/friends/pending": {answer: []friendship.PendingRequest{}, note: "direction: incoming (recebido) ou outgoing (mandado por você)."},
	"GET /api/friends/blocked": {answer: []user.User{}, note: shortUser},
	"GET /api/users/:id/relationship": {answer: struct {
		Type          string                `json:"type"`
		MutualFriends []user.User           `json:"mutual_friends"`
		MutualServers []server.MutualServer `json:"mutual_servers"`
	}{}, note: "type: none, friend, incoming (pedido recebido), outgoing (pedido mandado) ou blocked (você bloqueou). Quem bloqueou você aparece como none."},
	"GET /api/users/search": {query: []field{text("username", "Parte do @.").must()}, answer: []user.User{},
		note: "Até 20 pessoas; bots não aparecem. De cada uma vêm só id, nome, @, foto, estilo do nome e datas; os outros campos vêm vazios."},

	"POST /api/friends/request":             {body: []field{text("username", "O @ da pessoa.").must()}, fields: []field{text("message", "").must(), oneOf("result", "accepted: a pessoa já tinha pedido, e vocês viraram amigos.", friendship.RequestSent, friendship.RequestAccepted).must()}, status: http.StatusCreated},
	"DELETE /api/friends/request/:username": {fields: doneAnswer, note: exactName},
	"PUT /api/friends/:username/accept":     {fields: doneAnswer, note: exactName},
	"PUT /api/friends/:username/decline":    {fields: doneAnswer, note: exactName},
	"DELETE /api/friends/:username":         {fields: doneAnswer, note: exactName},
	"PUT /api/users/:id/block":              {fields: doneAnswer, note: "Desfaz a amizade ou o pedido entre vocês."},
	"DELETE /api/users/:id/block":           {fields: doneAnswer},
}
