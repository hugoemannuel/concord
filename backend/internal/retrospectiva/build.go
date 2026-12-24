package retrospectiva

import (
	"slices"
	"time"

	"gin-quickstart/backend/internal/badge"
	"gin-quickstart/backend/internal/level"
)

// O que é pouco demais para virar tela.
const (
	minVoiceSeconds     = 5 * 60
	minCompanionSeconds = 10 * 60
	minLiveSeconds      = 10 * 60
	minReactions        = 3
)

// raw é o que saiu do banco para uma pessoa.
type raw struct {
	account
	period        period
	messages      int
	busiest       *DayCount
	place         *Place
	slots         []slot
	voiceSum      int64
	voiceLongest  int64
	people        int
	companion     *Companion
	recentLives   int
	given         int
	favorite      *Favorite
	received      int
	friends       int
	badges        []badge.Badge
	distributions map[string]distribution
}

// voice: a participação gravada perde o começo de quem saiu e voltou à mesma
// call, e o contador do nível não conta quem estava sozinho. Os dois ficam
// abaixo do real; vale o maior.
func (r raw) voice() int64 { return max(r.voiceSum, r.VoiceSeconds) }

func buildStory(r raw) *Story {
	lvl, _, _ := level.FromXP(r.XP)
	days := daysOf(r)
	return &Story{
		Person:    Person{Name: r.Name, AvatarURL: r.AvatarURL},
		Days:      days,
		Messages:  messagesOf(r),
		Hours:     hoursOf(r.slots),
		Voice:     voiceOf(r),
		Lives:     livesOf(r),
		Reactions: reactionsOf(r),
		Badges:    badgesOf(r.badges, r.period),
		Level:     lvl,
		Friends:   r.friends,
		Gifts:     r.Gifts,
		Ranks:     ranksOf(r),
		Title:     titleFor(factsOf(r, days.Total)),
	}
}

func daysOf(r raw) Days {
	since := r.CreatedAt
	newcomer := !since.Before(r.period.From)
	if !newcomer {
		since = r.period.From
	}
	// To é exclusivo: na virada, o último dia é 31/12.
	until := r.period.To.Add(-time.Microsecond)
	d := Days{Since: dateOf(since), Until: dateOf(until), Active: []string{}, Newcomer: newcomer}
	d.Total = daysBetween(d.Since, d.Until) + 1
	for _, s := range r.slots {
		d.Active = append(d.Active, s.Day)
	}
	d.Active = slices.Compact(d.Active) // vêm em ordem
	return d
}

func daysBetween(from, to string) int {
	a, _ := time.Parse(time.DateOnly, from)
	b, _ := time.Parse(time.DateOnly, to)
	return int(b.Sub(a).Hours() / 24)
}

func messagesOf(r raw) *Messages {
	if r.messages == 0 {
		return nil
	}
	return &Messages{Total: r.messages, BusiestDay: r.busiest, Place: r.place}
}

// hoursOf: a hora em que a pessoa apareceu em mais dias (no empate, a mais tarde).
func hoursOf(slots []slot) *Hours {
	if len(slots) < minSlots {
		return nil
	}
	h := &Hours{}
	for _, s := range slots {
		h.Counts[s.Hour]++
	}
	for i, n := range h.Counts {
		if n >= h.Counts[h.Favorite] {
			h.Favorite = i
		}
	}
	return h
}

func voiceOf(r raw) *Voice {
	total := r.voice()
	if total < minVoiceSeconds {
		return nil
	}
	v := &Voice{Seconds: total, LongestSeconds: max(r.voiceLongest, r.LongestSession), People: r.people}
	if r.companion != nil && r.companion.Seconds >= minCompanionSeconds {
		v.Companion = r.companion
	}
	return v
}

func livesOf(r raw) *Lives {
	if r.StreamSeconds < minLiveSeconds {
		return nil
	}
	return &Lives{Seconds: r.StreamSeconds, Recent: r.recentLives}
}

func reactionsOf(r raw) *Reactions {
	if r.given+r.received < minReactions {
		return nil
	}
	return &Reactions{Given: r.given, Received: r.received, Favorite: r.favorite}
}

var rarityOrder = []string{badge.RarityCommon, badge.RarityRare, badge.RarityEpic, badge.RarityLegendary, badge.RarityMythic}

// badgesOf: os tiers conquistados no período; o mais raro e, entre iguais, o
// mais novo.
func badgesOf(list []badge.Badge, p period) *Badges {
	out := &Badges{}
	best, bestAt := -1, time.Time{}
	for _, b := range list {
		for _, t := range b.Tiers {
			if t.UnlockedAt == nil || t.UnlockedAt.Before(p.From) || !t.UnlockedAt.Before(p.To) {
				continue
			}
			out.Count++
			rank := slices.Index(rarityOrder, t.Rarity)
			if rank > best || (rank == best && t.UnlockedAt.After(bestAt)) {
				best, bestAt = rank, *t.UnlockedAt
				out.Rarest = Rarest{Category: b.Category, Tier: t.Tier, Name: t.Name, Rarity: t.Rarity}
			}
		}
	}
	if out.Count == 0 {
		return nil
	}
	return out
}

// ranksOf: quem se ocultou dos ranks não recebe posição.
func ranksOf(r raw) []Rank {
	if !r.ShowInRankings {
		return []Rank{}
	}
	return ranksFor(r.distributions, map[string]int64{
		MetricMessages:  int64(r.messages),
		MetricVoice:     r.voice(),
		MetricReactions: int64(r.given),
	})
}

func factsOf(r raw, days int) facts {
	f := facts{
		Days: days, Messages: r.messages, Slots: len(r.slots),
		VoiceSeconds: r.voice(), LiveSeconds: r.StreamSeconds,
		People: r.people, Friends: r.friends,
		ReactionsGiven: r.given, ReactionsReceived: r.received,
	}
	for _, s := range r.slots {
		switch {
		case s.Hour < 5:
			f.NightSlots++
		case s.Hour < 9:
			f.MorningSlots++
		}
	}
	return f
}
