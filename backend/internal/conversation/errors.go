package conversation

import (
	"errors"
	"fmt"
)

var (
	ErrNotFound       = errors.New("conversation not found")
	ErrNotParticipant = errors.New("you are not a participant of this conversation")
	ErrNotGroup       = errors.New("this conversation is not a group")
	ErrIsGroup        = errors.New("not allowed in a group conversation")
	ErrGroupFull      = fmt.Errorf("group conversations are limited to %d members", MaxGroupMembers)
	ErrGroupEmpty     = errors.New("pick at least one friend")
	ErrNotOwner       = errors.New("only the group owner can do this")
	ErrOnlyFriends    = errors.New("you can only add friends to a group")
	ErrInvalidName    = errors.New("invalid group name")
)
