package plugin

import (
	"slices"
	"strings"
)

// transitions: o que o time pode decidir, por origem e estado de partida. Aprovar
// um hospedado passa por canApprove, que exige uma versão pedida pelo autor.
var transitions = map[Status][]Status{
	StatusDraft:    {StatusRemoved},
	StatusPending:  {StatusApproved, StatusRejected, StatusRemoved},
	StatusApproved: {StatusRejected, StatusRemoved},
	StatusRejected: {StatusApproved, StatusRemoved},
	StatusRemoved:  {StatusDraft, StatusApproved},
}

// CanTransition diz se o time pode mover o plugin de from para to.
func CanTransition(from, to Status) bool {
	return slices.Contains(transitions[from], to)
}

// Decision é o que o time respondeu sobre uma ficha.
type Decision struct {
	Status Status  `json:"status"`
	Note   *string `json:"note"`
	// Version é a versão que o time abriu. Obrigatória nos hospedados quando há
	// uma em revisão: ninguém aprova o que não viu.
	Version *int `json:"version"`
}

// checkDecision valida a decisão contra o estado atual da ficha.
func checkDecision(p Plugin, d Decision) error {
	if p.ReviewVersion != nil && p.Status == StatusApproved && d.Status != StatusRemoved {
		return checkUpdate(p, d)
	}
	if !CanTransition(p.Status, d.Status) {
		return ErrInvalidTransition
	}
	if err := checkSource(p, d); err != nil {
		return err
	}
	return ValidateNote(p.Status, d.Status, d.Note)
}

// checkSource: aprovar um hospedado exige a versão que o autor pediu; rascunho
// só existe nos hospedados (o de URL volta do "tirado do ar" aprovado).
func checkSource(p Plugin, d Decision) error {
	if p.Source == SourceHosted && d.Status == StatusApproved {
		return sameVersion(p, d)
	}
	if p.Source != SourceHosted && d.Status == StatusDraft {
		return ErrInvalidTransition
	}
	return nil
}

// checkUpdate: a versão nova de um plugin que já está na vitrine.
func checkUpdate(p Plugin, d Decision) error {
	if d.Status != StatusApproved && d.Status != StatusRejected {
		return ErrInvalidTransition
	}
	if err := sameVersion(p, d); err != nil {
		return err
	}
	return ValidateNote(StatusPending, d.Status, d.Note)
}

func sameVersion(p Plugin, d Decision) error {
	if p.ReviewVersion == nil {
		return ErrInvalidTransition
	}
	if d.Version == nil || *d.Version != *p.ReviewVersion {
		return ErrVersionChanged
	}
	return nil
}

// ValidateNote: o motivo tem até 500 caracteres e é obrigatório ao retirar da
// vitrine ou do ar.
func ValidateNote(from, to Status, note *string) error {
	if note != nil && len([]rune(*note)) > maxNoteRunes {
		return ErrInvalidNote
	}
	withdraw := to == StatusRemoved || (from == StatusApproved && to == StatusRejected)
	if withdraw && (note == nil || strings.TrimSpace(*note) == "") {
		return ErrNoteRequired
	}
	return nil
}
