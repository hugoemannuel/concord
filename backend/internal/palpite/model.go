// Package palpite: quem assiste a live de um amigo numa call palpita com
// pontos em uma de duas opções. O resultado é marcado à mão por quem abriu
// ou por quem transmite, ou vem sozinho: da Riot no League of Legends e no
// Teamfight Tactics, com a partida ao vivo (auto.go), e do histórico do
// jogador no Dota 2 e no CS2 (auto_history.go); um Resolver por modo. Os pontos são os comprados (R$ 1 = 1
// ponto), no razão único dos créditos, que o palpite só vê pela Wallet
// (wallet.go): pontos não se sacam e não se vendem. ADR 0081, 0086 e 0088;
// spec em
// docs/superpowers/specs/2026-12-03-palpites-e-riot-design.md.
package palpite

import (
	"errors"
	"time"
)

// Status de um palpite (coluna palpites.status).
type Status string

const (
	StatusOpen      Status = "open"
	StatusLocked    Status = "locked"
	StatusResolved  Status = "resolved"
	StatusCancelled Status = "cancelled"
)

// Mode: manual (quem abriu ou transmite marca) ou automático: pela Riot,
// com a partida ao vivo (lol, tft), ou pelo histórico do jogador, depois que
// a partida termina (dota, cs2; ADR 0104).
type Mode string

const (
	ModeManual Mode = "manual"
	ModeLoL    Mode = "lol"
	ModeTFT    Mode = "tft"
	ModeDota   Mode = "dota"
	ModeCS2    Mode = "cs2"
)

// Automatic: o resultado vem sozinho de um Resolver (Options.Resolvers).
func (m Mode) Automatic() bool { return m == ModeLoL || m == ModeTFT || m.History() }

// History: o resultado vem do histórico do jogador (HistoryResolver), sem
// partida ao vivo.
func (m Mode) History() bool { return m == ModeDota || m == ModeCS2 }

// As duas opções de um palpite.
const (
	OptionA = "a"
	OptionB = "b"
)

// Valores da spec.
const (
	InitialPoints = 1000
	// MinStake: cada palpite (o primeiro e cada aumento) é de pelo menos
	// isso. Não há teto: o limite é o saldo.
	MinStake = 5
	// CompatMaxStake: o max_stake que os apps antigos leem para validar o
	// campo (grande o bastante para nunca barrar um palpite válido).
	CompatMaxStake = 1_000_000_000
	DefaultWindow  = 180
	MaxQuestion    = 80
	MaxOption      = 30
)

// Windows: as janelas aceitas, em segundos.
var Windows = []int{60, 180, 300, 600}

// Prazos do ciclo de vida.
const (
	// ManualTimeout: manual travado sem resultado por esse tempo cancela.
	ManualTimeout = 6 * time.Hour
	// LiveGrace: depois do fim da live, o manual tem esse tempo para ser marcado.
	LiveGrace = 30 * time.Minute
	// RecentWindow: encerrados que ainda aparecem na lista da call.
	RecentWindow = 5 * time.Minute
	// Por histórico (Dota 2, CS2): a partida pode ter começado até isso
	// antes de abrir, e palpites abertos depois desse tempo de jogo cancelam.
	// No LoL e no TFT não há limite: abre com o jogo em qualquer ponto.
	MaxGameAge = 300 * time.Second
	// LoL: espera a partida começar por até isso.
	MatchWait = 15 * time.Minute
	// LoL: confere partida e resultado a cada AutoEvery.
	AutoEvery = 30 * time.Second
	// LoL: desiste do resultado depois disso desde o início da partida.
	// Por histórico: sem partida até MatchWait + AutoGiveUp depois de abrir,
	// cancela.
	AutoGiveUp = 3 * time.Hour
	// Por histórico (Dota 2, CS2): a primeira consulta só depois disso desde
	// a abertura (antes, nenhuma partida terminou; poupa a cota do serviço)
	// e as outras no máximo a cada HistoryEvery.
	HistoryFirstCheck = 10 * time.Minute
	HistoryEvery      = 60 * time.Second
)

// Por que uma conta não pode palpitar (blocked).
const (
	BlockedBot   = "bot"
	BlockedGuest = "guest"
	BlockedEmail = "email"
)

var (
	ErrNotFound           = errors.New("palpite não encontrado")
	ErrNotParticipant     = errors.New("você não está nesta call")
	ErrNotEligible        = errors.New("esta conta não pode palpitar")
	ErrForbidden          = errors.New("você não pode fazer isso neste palpite")
	ErrInvalid            = errors.New("dados do palpite inválidos")
	ErrNoLive             = errors.New("essa pessoa não está transmitindo")
	ErrAlreadyActive      = errors.New("já existe um palpite ativo nesta live")
	ErrClosed             = errors.New("os palpites já fecharam")
	ErrWrongSide          = errors.New("você já palpitou na outra opção")
	ErrStakeLimit         = errors.New("o palpite é de pelo menos 5 pontos")
	ErrNoBet              = errors.New("você ainda não palpitou neste palpite")
	ErrNoRequest          = errors.New("não há pedido de cancelamento neste palpite")
	ErrCancelWait         = errors.New("espere um pouco para pedir o cancelamento de novo")
	ErrInsufficientPoints = errors.New("pontos insuficientes")
	ErrAutoUnavailable    = errors.New("resultado automático indisponível")
	// ErrStale: o palpite mudou de status antes (outra ação chegou primeiro).
	ErrStale = errors.New("o palpite mudou enquanto era alterado")
)

// NotEligibleError: a conta não pode palpitar; Reason é o motivo da tela
// (bot, guest, email). errors.Is(err, ErrNotEligible) vale.
type NotEligibleError struct{ Reason string }

func (e *NotEligibleError) Error() string        { return ErrNotEligible.Error() + ": " + e.Reason }
func (e *NotEligibleError) Is(target error) bool { return target == ErrNotEligible }

// Auto: de onde vem o resultado automático (só nos modos automáticos).
// RiotID é a conta mostrada (o nome do campo ficou do LoL).
type Auto struct {
	RiotID string `json:"riot_id"`
	State  string `json:"state"`
}

// Estados de Auto.State. No modo por histórico não há in_game: aguarda até
// encerrar.
const (
	AutoWaiting  = "waiting"
	AutoInGame   = "in_game"
	AutoFinished = "finished"
)

// MyBet: o palpite de quem pediu. Points é o que está no palpite agora
// (depois da trava, o que ficou); Staked, o que a pessoa pôs; Excess, a
// escolha para o excesso. Kept e Returned: aberto, quanto ficaria e quanto
// voltaria se travasse agora (com os totais de agora); depois da trava, o
// que ficou e o que voltou. Payout só depois de resolvido ou cancelado.
type MyBet struct {
	Option   string `json:"option"`
	Points   int    `json:"points"`
	Payout   int    `json:"payout"`
	Staked   int    `json:"staked"`
	Excess   string `json:"excess"`
	Kept     int    `json:"kept"`
	Returned int    `json:"returned"`
}

// PoolStake: uma aposta sem dono (o app refaz com elas a conta do excesso
// de um palpite que ainda vai pôr mais pontos).
type PoolStake struct {
	Option string `json:"option"`
	Points int    `json:"points"`
	Excess string `json:"excess"`
}

// Palpite é uma linha de palpites com os totais das apostas. Os campos sem
// JSON são do ciclo de vida e do modo automático.
type Palpite struct {
	ID        string    `json:"id"`
	CallID    string    `json:"call_id"`
	SharerID  string    `json:"sharer_id"`
	OpenerID  string    `json:"opener_id"`
	Question  string    `json:"question"`
	OptionA   string    `json:"option_a"`
	OptionB   string    `json:"option_b"`
	Mode      Mode      `json:"mode"`
	Status    Status    `json:"status"`
	Winner    string    `json:"winner"`
	ClosesAt  time.Time `json:"closes_at"`
	CreatedAt time.Time `json:"created_at"`
	TotalA    int       `json:"total_a"`
	TotalB    int       `json:"total_b"`
	CountA    int       `json:"count_a"`
	CountB    int       `json:"count_b"`
	Auto      *Auto     `json:"auto"`
	My        *MyBet    `json:"my"`
	// ProjectedA/B: os totais se travasse agora, com as escolhas de agora
	// (depois da trava, os totais). Stakes: as apostas sem dono (pool.go).
	ProjectedA int         `json:"projected_a"`
	ProjectedB int         `json:"projected_b"`
	Stakes     []PoolStake `json:"stakes"`
	// Travado: o pedido de cancelamento pendente ou a última recusa (cancel.go).
	CancelRequest *CancelRequestView `json:"cancel_request"`
	CancelRefused *CancelRefusedView `json:"cancel_refused"`

	LockedAt    *time.Time `json:"-"`
	SettledAt   *time.Time `json:"-"`
	LiveEndedAt *time.Time `json:"-"`
	// Modos automáticos: a conta fixada quando o palpite abriu (a mostrada no
	// painel, o id da conta e a plataforma; GameAccount), a partida (Ref do
	// Resolver) e quando ela começou. Os nomes ficaram do LoL; no Dota e no
	// CS2 as mesmas colunas guardam a conta e a partida (ADR 0104).
	RiotLabel    string     `json:"-"`
	RiotPUUID    string     `json:"-"`
	RiotPlatform string     `json:"-"`
	RiotMatch    string     `json:"-"`
	RiotStarted  *time.Time `json:"-"`
	RiotChecked  *time.Time `json:"-"`
	// Limite de taxa: sem consultar a Riot até RiotWaitUntil; RiotWaited é o
	// total já esperado (não conta nos 15 min de espera da partida).
	RiotWaitUntil *time.Time    `json:"-"`
	RiotWaited    time.Duration `json:"-"`
}

// Active: ainda aberto ou travado.
func (p Palpite) Active() bool { return p.Status == StatusOpen || p.Status == StatusLocked }

// Bet é a aposta de uma pessoa num palpite: Points é o que está no palpite
// agora; Keep, a escolha de manter tudo se o lado dela ficar mais pesado
// (excess.go).
type Bet struct {
	UserID string
	Option string
	Points int
	Keep   bool
}

// Account: o que decide se a conta pode palpitar e ganhar ponto.
type Account struct {
	IsBot, IsGuest, EmailVerified bool
}

// blockedReason: bot, convidado e e-mail não confirmado, nessa ordem.
func blockedReason(a Account) string {
	switch {
	case a.IsBot:
		return BlockedBot
	case a.IsGuest:
		return BlockedGuest
	case !a.EmailVerified:
		return BlockedEmail
	}
	return ""
}

// BlockedReason: o motivo de um ErrNotEligible ("" para outros erros).
func BlockedReason(err error) string {
	var ne *NotEligibleError
	if errors.As(err, &ne) {
		return ne.Reason
	}
	return ""
}
