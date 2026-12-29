// Package permission calcula o que cada membro pode ver e fazer num servidor,
// no modelo do Discord: permissões em bits, cargo @everyone, cargos com
// posição (hierarquia) e sobrescritas por canal.
package permission

import (
	"errors"
	"net/http"
)

// Bits de permissão. O Postgres (BIGINT) e o Go (int64) aceitam até 63 bits;
// usamos no máximo 53 bits positivos (0..52) para caber com precisão em `number`
// do JS (Number.MAX_SAFE_INTEGER) sem quebrar o contrato JSON dos apps antigos.
// No app, lib/permissions.ts faz o bitwise com BigInt internamente (ADR 0142).
// Os números são contrato com o app: não mudar.
const (
	ViewChannel     int64 = 1 << 0
	ManageChannels  int64 = 1 << 1
	ManageRoles     int64 = 1 << 2
	ManageServer    int64 = 1 << 3
	CreateInvite    int64 = 1 << 4
	KickMembers     int64 = 1 << 5
	BanMembers      int64 = 1 << 6
	Administrator   int64 = 1 << 7
	SendMessages    int64 = 1 << 8
	AttachFiles     int64 = 1 << 9
	AddReactions    int64 = 1 << 10
	MentionEveryone int64 = 1 << 11
	ManageMessages  int64 = 1 << 12
	ReadHistory     int64 = 1 << 13
	// Ver o registro de auditoria do servidor (quem fez cada ação de
	// moderação e administração). Fora do @everyone. Ver
	// docs/adr/0036-registro-de-auditoria.md.
	ViewAuditLog int64 = 1 << 14
	// Enviar emojis personalizados novos ao servidor (vale no servidor todo).
	// Ver docs/adr/0028-emojis-personalizados.md.
	AddEmojis         int64 = 1 << 15
	Connect           int64 = 1 << 16
	Speak             int64 = 1 << 17
	Stream            int64 = 1 << 18
	MuteMembers       int64 = 1 << 19
	DeafenMembers     int64 = 1 << 20
	MoveMembers       int64 = 1 << 21
	UseSoundboard     int64 = 1 << 22
	ManageExpressions int64 = 1 << 23
	DisconnectMembers int64 = 1 << 24
	// Convidar visitantes: gerar o link que põe alguém de fora do servidor só
	// na call em que você está (docs/adr/0017-visitante-na-call.md). Fora do
	// @everyone: só o dono, o Administrador e cargos que ganharem.
	InviteGuests int64 = 1 << 25
	// Apelido no servidor: o próprio (todo mundo, como no Discord) e o dos
	// outros (moderação, respeitando a hierarquia). Mesmos bits do Discord.
	ChangeNickname  int64 = 1 << 26
	ManageNicknames int64 = 1 << 27
	// Enviar sons para a mesa de áudio e figurinhas novas ao servidor (valem
	// no servidor todo, não por canal). Ver docs/adr/0013-mesa-de-audio-por-servidor.md.
	AddSounds   int64 = 1 << 28
	AddStickers int64 = 1 << 29
	// Mensagens /tts (lidas em voz para quem está em call). Bit alto para não
	// disputar os vizinhos livres com outras permissões.
	SendTTSMessages int64 = 1 << 30
	// Usar emojis e figurinhas de outros servidores: vale no servidor onde a
	// mensagem vai, e por canal (ADR 0054). Ligada no @everyone.
	UseExternalEmojis int64 = 1 << 31
	// Trancar e destrancar a sala de voz e aceitar/recusar pedidos para entrar
	// ("bater na porta"). Fora do @everyone; vale por canal de voz (ADR 0142).
	LockVoiceChannel int64 = 1 << 32
	// Iniciar votação de castigo contra um membro na call. Fora do @everyone;
	// vale no servidor todo (o castigo vale em todas as calls do servidor).
	StartCastigo int64 = 1 << 33
)

// Names: nome de cada bit (o mesmo do app e de testdata/vectors.json).
var Names = map[string]int64{
	"VIEW_CHANNEL":         ViewChannel,
	"MANAGE_CHANNELS":      ManageChannels,
	"MANAGE_ROLES":         ManageRoles,
	"MANAGE_SERVER":        ManageServer,
	"CREATE_INVITE":        CreateInvite,
	"KICK_MEMBERS":         KickMembers,
	"BAN_MEMBERS":          BanMembers,
	"ADMINISTRATOR":        Administrator,
	"SEND_MESSAGES":        SendMessages,
	"ATTACH_FILES":         AttachFiles,
	"ADD_REACTIONS":        AddReactions,
	"MENTION_EVERYONE":     MentionEveryone,
	"MANAGE_MESSAGES":      ManageMessages,
	"READ_MESSAGE_HISTORY": ReadHistory,
	"CONNECT":              Connect,
	"SPEAK":                Speak,
	"STREAM":               Stream,
	"MUTE_MEMBERS":         MuteMembers,
	"DEAFEN_MEMBERS":       DeafenMembers,
	"MOVE_MEMBERS":         MoveMembers,
	"USE_SOUNDBOARD":       UseSoundboard,
	"MANAGE_EXPRESSIONS":   ManageExpressions,
	"DISCONNECT_MEMBERS":   DisconnectMembers,
	"INVITE_GUESTS":        InviteGuests,
	"CHANGE_NICKNAME":      ChangeNickname,
	"MANAGE_NICKNAMES":     ManageNicknames,
	"ADD_SOUNDS":           AddSounds,
	"ADD_STICKERS":         AddStickers,
	"ADD_EMOJIS":           AddEmojis,
	"SEND_TTS_MESSAGES":    SendTTSMessages,
	"VIEW_AUDIT_LOG":       ViewAuditLog,
	"USE_EXTERNAL_EMOJIS":  UseExternalEmojis,
	"LOCK_VOICE_CHANNEL":   LockVoiceChannel,
	"START_CASTIGO":        StartCastigo,
}

// All é a soma de todos os bits conhecidos (dono e ADMINISTRATOR).
const All = ViewChannel | ManageChannels | ManageRoles | ManageServer | CreateInvite |
	KickMembers | BanMembers | Administrator | SendMessages | AttachFiles | AddReactions |
	MentionEveryone | ManageMessages | ReadHistory | Connect | Speak | Stream |
	MuteMembers | DeafenMembers | MoveMembers | DisconnectMembers | InviteGuests | UseSoundboard | ManageExpressions |
	ChangeNickname | ManageNicknames | AddSounds | AddStickers | SendTTSMessages | AddEmojis |
	ViewAuditLog | UseExternalEmojis | LockVoiceChannel | StartCastigo

// DefaultEveryone: o que qualquer membro faz num servidor novo. Nos servidores
// que já existiam, a migration 000039 ligou o CHANGE_NICKNAME no @everyone, a
// 000127 o SEND_TTS_MESSAGES (ver docs/adr/0012-tts-no-cliente.md) e a 000125
// o ADD_SOUNDS e o ADD_STICKERS; a 000174 o ADD_EMOJIS; a 000192 o
// USE_EXTERNAL_EMOJIS.
const DefaultEveryone = ViewChannel | SendMessages | AttachFiles | AddReactions | ReadHistory |
	CreateInvite | Connect | Speak | Stream | UseSoundboard | ChangeNickname |
	AddSounds | AddStickers | SendTTSMessages | AddEmojis | UseExternalEmojis

// BotsRoleName é o nome fixo do cargo de sistema exclusivo para bots do servidor.
const BotsRoleName = "Bots"

// EveryoneName é o nome fixo do cargo padrão.
const EveryoneName = "@everyone"

// Tipos de canal (os mesmos de channel.TypeText/TypeVoice; repetidos aqui
// para este pacote não depender de channel).
const (
	ChannelText  = "text"
	ChannelVoice = "voice"
	ChannelForum = "forum"
)

// Alvos de sobrescrita de canal.
const (
	TargetRole   = "role"
	TargetMember = "member"
)

// suspendedServerError é um "sem permissão" específico para servidor suspenso:
// para quem só checa ErrMissingPermission continua sendo falta de permissão.
type suspendedServerError struct{}

func (suspendedServerError) Error() string {
	return "Este servidor foi suspenso pela equipe da Salinha."
}

func (suspendedServerError) Unwrap() error { return ErrMissingPermission }

var (
	ErrNotMember         = errors.New("you are not a member of this server")
	ErrMissingPermission = errors.New("você não tem permissão para isso")
	ErrChannelNotFound   = errors.New("channel not found")
	// ErrServerSuspended: o servidor foi suspenso pela equipe da Salinha (ADR 0154).
	ErrServerSuspended error = suspendedServerError{}
)

// HTTPError: status e código para os erros deste pacote; ok=false se err não
// é um deles (cada handler trata o resto).
func HTTPError(err error) (status int, code string, ok bool) {
	switch {
	case errors.Is(err, ErrServerSuspended):
		return http.StatusForbidden, "server_suspended", true
	case errors.Is(err, ErrRulesPending):
		return http.StatusForbidden, "rules_pending", true
	case errors.Is(err, ErrMissingPermission):
		return http.StatusForbidden, "missing_permission", true
	case errors.Is(err, ErrNotMember):
		return http.StatusForbidden, "not_member", true
	case errors.Is(err, ErrChannelNotFound):
		return http.StatusNotFound, "channel_not_found", true
	case errors.Is(err, ErrAgeRestricted):
		return http.StatusForbidden, "age_restricted", true
	}
	return 0, "", false
}

// Has: perms tem todos os bits de want.
func Has(perms, want int64) bool {
	return perms&want == want
}

// Normalize descarta bits desconhecidos (o app pode mandar lixo). App antigo
// manda o 1<<31 como inteiro de 32 bits com sinal (negativo, bits 32..63 em 1):
// corta para uint32 antes de filtrar por All para não ligar bits >= 32 (ADR 0142).
func Normalize(perms int64) int64 {
	if perms < 0 {
		perms = int64(uint32(perms))
	}
	return perms & All
}
