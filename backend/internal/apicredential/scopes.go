package apicredential

import (
	"slices"

	"gin-quickstart/backend/internal/platform/authctx"
)

// Escopos do token pessoal e do OAuth. O bot não tem escopo.
const (
	ScopeProfileRead   = "perfil.ler"
	ScopeProfileEdit   = "perfil.editar"
	ScopeServersRead   = "servidores.ler"
	ScopeServersManage = "servidores.gerenciar"
	ScopeMessagesRead  = "mensagens.ler"
	ScopeMessagesSend  = "mensagens.enviar"
	ScopeFriendsRead   = "amigos.ler"
	ScopeFriendsManage = "amigos.gerenciar"
	ScopeBotsManage    = "bots.gerenciar"
)

// Scope é um escopo com a frase que a pessoa lê ao autorizar.
type Scope struct {
	ID      string `json:"id"`
	Summary string `json:"summary"`
}

// Scopes: todos, na ordem em que aparecem para a pessoa.
var Scopes = []Scope{
	{ScopeProfileRead, "Ver o seu perfil"},
	{ScopeProfileEdit, "Mudar o seu perfil, o seu status e a sua foto"},
	{ScopeServersRead, "Ver os seus servidores, canais, cargos, membros e eventos"},
	{ScopeServersManage, "Criar e administrar servidores, com as permissões que você tem"},
	{ScopeMessagesRead, "Ler e buscar as mensagens que você vê"},
	{ScopeMessagesSend, "Mandar, editar e apagar mensagens por você"},
	{ScopeFriendsRead, "Ver os seus amigos e pedidos de amizade"},
	{ScopeFriendsManage, "Mandar e responder pedidos de amizade, remover e bloquear pessoas"},
	{ScopeBotsManage, "Criar e administrar os seus bots e plugins"},
}

// ValidScope diz se o escopo existe.
func ValidScope(id string) bool {
	return slices.ContainsFunc(Scopes, func(s Scope) bool { return s.ID == id })
}

// cleanScopes confere e tira os repetidos, na ordem de Scopes. O bot não leva escopo.
func cleanScopes(kind authctx.Kind, scopes []string) ([]string, error) {
	if kind == authctx.Bot {
		return []string{}, nil
	}
	for _, id := range scopes {
		if !ValidScope(id) {
			return nil, ErrInvalidScope
		}
	}
	clean := []string{}
	for _, s := range Scopes {
		if slices.Contains(scopes, s.ID) {
			clean = append(clean, s.ID)
		}
	}
	if len(clean) == 0 {
		return nil, ErrNoScopes
	}
	return clean, nil
}
