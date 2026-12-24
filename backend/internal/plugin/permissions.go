package plugin

import "slices"

// Permissões que uma ficha pode pedir. Quem cumpre é o app (a ponte do SDK);
// aqui valem na CSP da página (internet) e no armazenamento.
const (
	PermContext      = "contexto"
	PermReadMessages = "mensagens.ler"
	PermSendMessages = "mensagens.enviar"
	PermStorage      = "armazenamento"
	PermNotices      = "avisos"
	PermInternet     = "internet"
)

// AllPermissions na ordem em que o app mostra.
var AllPermissions = []string{
	PermContext, PermReadMessages, PermSendMessages, PermStorage, PermNotices, PermInternet,
}

// NormalizePermissions devolve a lista sem repetição, na ordem de AllPermissions;
// nome desconhecido é erro.
func NormalizePermissions(raw []string) ([]string, error) {
	for _, p := range raw {
		if !slices.Contains(AllPermissions, p) {
			return nil, ErrInvalidPermission
		}
	}
	return KeepPermissions(AllPermissions, raw), nil
}

// KeepPermissions: as de declared que também estão em accepted.
func KeepPermissions(declared, accepted []string) []string {
	out := []string{}
	for _, p := range declared {
		if slices.Contains(accepted, p) {
			out = append(out, p)
		}
	}
	return out
}
