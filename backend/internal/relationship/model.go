// Package relationship diz que vínculo quem vê tem com outra pessoa: ela
// mesma, amizade aceita ou pelo menos um servidor em comum. O oficial, em que
// todo mundo está, é um caso à parte (ADR 0144): dá para pedir amizade, mas não
// para mandar mensagem direta; só os bots dele contam como servidor em comum, e o
// dono dele, o admin, recebe mensagem de qualquer pessoa.
// Sem vínculo, a pessoa só aparece com o nome de exibição e a customização do
// perfil (sem o @ e sem os atalhos para mensagem e amizade).
package relationship

// Kind é o vínculo de quem vê com a pessoa vista. Vai no JSON como
// `relationship` para o app decidir o que mostrar.
type Kind string

const (
	Self         Kind = "self"
	Friend       Kind = "friend"
	SharedServer Kind = "shared_server"
	// OfficialServer: só o servidor oficial em comum.
	OfficialServer Kind = "official_server"
	// OfficialOwner: o dono do servidor oficial, sem amizade nem outro servidor em comum.
	OfficialOwner Kind = "official_owner"
	None           Kind = "none"
)

// Linked: há vínculo. Vínculo desconhecido (vazio) conta como sem vínculo.
func (k Kind) Linked() bool {
	return k == Self || k == Friend || k == SharedServer
}

// ShowsUsername: o cartão mostra o @, que é por onde se pede amizade.
func (k Kind) ShowsUsername() bool {
	return k.Linked() || k == OfficialServer || k == OfficialOwner
}
