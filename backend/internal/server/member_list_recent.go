package server

import (
	"sync"
	"time"
)

const (
	// bigMemberList: a partir de quantos membros a lista fica guardada. No servidor
	// pequeno a leitura é barata, e ele segue sempre com a lista do banco.
	bigMemberList = 500
	// memberListFresh: por quanto tempo. Cargo, entrada, saída e apelido apagam na
	// hora (forget); foto e estilo do nome podem atrasar isto, e o app já recebe a
	// mudança por evento.
	memberListFresh = 5 * time.Second
)

// recentMemberLists guarda por poucos segundos a lista dos servidores grandes:
// no oficial (3.280 membros, ~1 MB) eram 78 leituras iguais por minuto.
//
// A geração impede que uma leitura começada antes de uma mudança seja guardada
// depois dela (a mesma ideia do cache de permissões).
type recentMemberLists struct {
	mu    sync.Mutex
	lists map[string]recentMemberList
	gens  map[string]uint64
}

type recentMemberList struct {
	members []ServerMember
	until   time.Time
}

func newRecentMemberLists() *recentMemberLists {
	return &recentMemberLists{lists: map[string]recentMemberList{}, gens: map[string]uint64{}}
}

func (r *recentMemberLists) get(serverID string) ([]ServerMember, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	list, ok := r.lists[serverID]
	if !ok || !time.Now().Before(list.until) {
		delete(r.lists, serverID)
		return nil, false
	}
	return list.members, true
}

func (r *recentMemberLists) generation(serverID string) uint64 {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.gens[serverID]
}

// keep guarda a leitura que começou na geração gen, se nada mudou desde então.
func (r *recentMemberLists) keep(serverID string, gen uint64, members []ServerMember) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if len(members) < bigMemberList || r.gens[serverID] != gen {
		return
	}
	r.lists[serverID] = recentMemberList{members: members, until: time.Now().Add(memberListFresh)}
}

// forget: os membros do servidor mudaram; quem pedir agora lê do banco.
func (l *sharedMemberList) forget(serverID string) {
	r := l.recent
	r.mu.Lock()
	defer r.mu.Unlock()
	r.gens[serverID]++
	delete(r.lists, serverID)
}

// ForgetMembers apaga a lista guardada (permission.Service.OnInvalidate).
func (r *Repository) ForgetMembers(serverID string) { r.members.forget(serverID) }
