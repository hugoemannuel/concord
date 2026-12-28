package botrules

import (
	"context"
	"errors"
	"log"

	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/richmessage"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/ticket"
)

// fault é uma falha da regra: quem cuida do bot precisa mexer em algo. Fica na
// ficha até a regra dar certo ou mudar.
type fault struct{ reason string }

func (f *fault) Error() string { return f.reason }

// hiccup é uma falha que não é da regra (a pessoa não aceita DM, o servidor
// engasgou). O texto vai para quem usou, se há como dizer.
type hiccup struct{ text string }

func (h *hiccup) Error() string { return h.text }

const (
	noChannel = "O canal não existe mais ou o bot não o enxerga. Escolha outro ou dê acesso a ele."
	noDM      = "Não consegui escrever no seu privado. Confira se você aceita mensagens de quem divide servidor com você."
)

// failures traduz os erros dos serviços. A ordem não importa: cada um é um.
var failures = []struct {
	err  error
	fail error
}{
	{message.ErrRoomNotFound, &fault{noChannel}},
	{permission.ErrChannelNotFound, &fault{noChannel}},
	{message.ErrNoRoomAccess, &fault{"O bot não pode escrever neste canal. Dê a ele a permissão Enviar mensagens."}},
	{message.ErrAgeRestricted, &fault{"O canal é para maiores de 18 anos, e bots não entram nele."}},
	{permission.ErrAgeRestricted, &fault{"O canal é para maiores de 18 anos, e bots não entram nele."}},
	{permission.ErrNotMember, &fault{"O bot não está mais neste servidor."}},
	{permission.ErrMissingPermission, &fault{"Falta ao bot a permissão Gerenciar cargos."}},
	{role.ErrRoleNotFound, &fault{"O cargo não existe mais. Escolha outro."}},
	{role.ErrRoleHierarchy, &fault{"O cargo do bot está abaixo do cargo que ele tenta dar. Suba o cargo do bot nas configurações do servidor, em Cargos."}},
	{role.ErrManagedRole, &fault{"Este cargo é de um bot e não pode ser dado a ninguém."}},
	{role.ErrBotRole, &fault{"Este cargo é de um bot e não pode ser dado a ninguém."}},
	{role.ErrEveryoneRole, &fault{"Todo mundo já tem o @everyone. Escolha outro cargo."}},
	{role.ErrOwnerRoles, &hiccup{"Só quem é dono do servidor mexe nos próprios cargos."}},
	{role.ErrMemberNotFound, &hiccup{"Você não está mais no servidor."}},
	{message.ErrNotAuthor, &fault{"Falta ao bot a permissão Gerenciar mensagens."}},
	{message.ErrMessageNotFound, &hiccup{"A mensagem já foi apagada."}},
	{message.ErrInvalidReply, &hiccup{"A mensagem já foi apagada."}},
	{message.ErrSystemChannelDelete, &hiccup{"Mensagem de canal do sistema não pode ser apagada."}},
	{message.ErrTooManyReactions, &hiccup{"A mensagem já tem reações demais."}},
	{message.ErrExternalExpression, &fault{"O emoji é de outro servidor, e o bot não tem a permissão de usar emojis de fora."}},
	{message.ErrCannotMessage, &hiccup{noDM}},
	{message.ErrBlocked, &hiccup{noDM}},
	{message.ErrBotConversation, &hiccup{noDM}},
	{friendship.ErrCannotMessage, &hiccup{noDM}},
	{friendship.ErrBlocked, &hiccup{noDM}},
	{friendship.ErrBotUser, &hiccup{noDM}},
	{ticket.ErrMissingPermissions, &fault{"Faltam permissões ao bot. O ticket precisa de Ver canais, Enviar mensagens, Gerenciar canais e Gerenciar cargos."}},
	{ticket.ErrTooMany, &hiccup{"Há tickets demais abertos neste servidor. Tente de novo mais tarde."}},
	{ticket.ErrTooFast, &hiccup{"Você abriu tickets demais. Tente de novo daqui a pouco."}},
	{ticket.ErrBusy, &hiccup{"Seu ticket já está sendo aberto."}},
	{ticket.ErrNotTicket, &hiccup{"Isto só funciona dentro de um ticket."}},
	{interaction.ErrNotFound, &hiccup{"O tempo de resposta acabou."}},
	{interaction.ErrAlreadyAnswered, &hiccup{"Esta interação já foi respondida."}},
}

// explain devolve *fault ou *hiccup; nil continua nil.
func explain(err error) error {
	var f *fault
	var h *hiccup
	var invalid *richmessage.Error
	var limit *interaction.LimitError
	var open *ticket.AlreadyOpenError
	switch {
	case err == nil:
		return nil
	case errors.As(err, &f), errors.As(err, &h):
		return err
	case errors.As(err, &invalid):
		return &fault{"A mensagem não pôde sair: " + invalid.Error()}
	case errors.As(err, &open):
		return &hiccup{"Você já tem um ticket aberto: #" + fromPerson(open.Channel) + "."}
	case errors.As(err, &limit):
		return &hiccup{"O bot está respondendo rápido demais. Espere um pouco."}
	}
	for _, known := range failures {
		if errors.Is(err, known.err) {
			return known.fail
		}
	}
	if !errors.Is(err, context.Canceled) {
		log.Printf("[botrules] %v", err)
	}
	return &hiccup{"Algo deu errado. Tente de novo."}
}
