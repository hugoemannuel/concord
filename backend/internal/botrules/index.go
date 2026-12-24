package botrules

import (
	"sync"
	"time"
)

// index são as regras ligadas em memória: decidir se um evento interessa não vai
// ao banco. Quem o enche é o Engine (Load e Reload).
type index struct {
	mu   sync.RWMutex
	bots map[string]*botRules
}

// botRules são as regras de um bot, por gatilho.
type botRules struct {
	byTrigger map[string][]*liveRule
	commands  map[string]*liveRule
	buttons   map[string]*liveRule
}

// liveRule é uma regra em vigor.
type liveRule struct {
	Rule
	// want: o texto procurado, já comparável.
	want string

	mu sync.Mutex
	// marked e reason: o que a ficha já diz, para não gravar a cada uso.
	marked time.Time
	reason string
}

func newBotRules(rules []Rule) *botRules {
	b := &botRules{byTrigger: map[string][]*liveRule{}, commands: map[string]*liveRule{}, buttons: map[string]*liveRule{}}
	for _, r := range rules {
		live := &liveRule{Rule: r, want: fold(r.Trigger.Text)}
		if r.Status != nil && r.Status.LastError != nil {
			live.reason = *r.Status.LastError
		}
		b.byTrigger[r.Trigger.Type] = append(b.byTrigger[r.Trigger.Type], live)
		switch r.Trigger.Type {
		case OnCommand:
			b.commands[r.Trigger.Name] = live
		case OnButton:
			b.buttons[r.Trigger.CustomID] = live
		}
	}
	return b
}

// hears: há regra que depende do barramento (comando, botão e horário não).
func (b *botRules) hears() bool {
	for _, t := range []string{OnMessage, OnMention, OnMemberJoin, OnMemberLeave, OnReaction} {
		if len(b.byTrigger[t]) > 0 {
			return true
		}
	}
	return false
}

func (i *index) of(botID string) *botRules {
	i.mu.RLock()
	defer i.mu.RUnlock()
	return i.bots[botID]
}

// rule acha uma regra em vigor pelo id; nil se não há.
func (i *index) rule(botID, trigger, id string) *liveRule {
	if rules := i.of(botID); rules != nil {
		for _, rule := range rules.byTrigger[trigger] {
			if rule.ID == id {
				return rule
			}
		}
	}
	return nil
}

// set troca as regras de um bot; sem nenhuma, ele sai.
func (i *index) set(botID string, rules []Rule) {
	i.mu.Lock()
	defer i.mu.Unlock()
	if len(rules) == 0 {
		delete(i.bots, botID)
		return
	}
	i.bots[botID] = newBotRules(rules)
}

func (i *index) replace(bots map[string][]Rule) {
	next := make(map[string]*botRules, len(bots))
	for botID, rules := range bots {
		next[botID] = newBotRules(rules)
	}
	i.mu.Lock()
	defer i.mu.Unlock()
	i.bots = next
}

func (i *index) ids() []string {
	i.mu.RLock()
	defer i.mu.RUnlock()
	ids := make([]string, 0, len(i.bots))
	for id := range i.bots {
		ids = append(ids, id)
	}
	return ids
}
