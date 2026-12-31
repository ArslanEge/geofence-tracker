package realtime

import (
	"encoding/json"
	"testing"

	"github.com/google/uuid"
)

// newTestClient makes a client without a real connection: the hub only
// ever touches userID and the send channel.
func newTestClient(h *Hub, userID uuid.UUID, buffer int) *client {
	c := &client{hub: h, userID: userID, send: make(chan []byte, buffer)}
	h.register(c)
	return c
}

func TestSendOnlyReachesTheRightUser(t *testing.T) {
	h := NewHub()
	alice, bob := uuid.New(), uuid.New()
	aliceTab1 := newTestClient(h, alice, 4)
	aliceTab2 := newTestClient(h, alice, 4)
	bobTab := newTestClient(h, bob, 4)

	h.Send(alice, Event{Type: EventPosition, Data: PositionData{Lat: 1, Lon: 2}})

	for _, c := range []*client{aliceTab1, aliceTab2} {
		select {
		case msg := <-c.send:
			var ev struct {
				Type string       `json:"type"`
				Data PositionData `json:"data"`
			}
			if err := json.Unmarshal(msg, &ev); err != nil {
				t.Fatalf("invalid JSON: %v", err)
			}
			if ev.Type != EventPosition || ev.Data.Lat != 1 || ev.Data.Lon != 2 {
				t.Errorf("unexpected event %+v", ev)
			}
		default:
			t.Error("each of alice's connections should get the event")
		}
	}

	select {
	case msg := <-bobTab.send:
		t.Errorf("bob should not get alice's event, got %s", msg)
	default:
	}
}

func TestSlowClientIsDropped(t *testing.T) {
	h := NewHub()
	user := uuid.New()
	slow := newTestClient(h, user, 1)
	fast := newTestClient(h, user, 10)

	h.Send(user, Event{Type: EventPosition}) // fills slow's buffer
	h.Send(user, Event{Type: EventPosition}) // slow can't take it -> dropped

	// slow's channel must now be closed (after the one buffered message).
	<-slow.send
	if _, open := <-slow.send; open {
		t.Fatal("slow client's channel should be closed")
	}

	// fast still gets everything and is still registered.
	if len(fast.send) != 2 {
		t.Errorf("fast client should have 2 events, has %d", len(fast.send))
	}
	h.Send(user, Event{Type: EventPosition})
	if len(fast.send) != 3 {
		t.Error("fast client should still be registered")
	}
}

func TestUnregisterTwiceIsSafe(t *testing.T) {
	h := NewHub()
	c := newTestClient(h, uuid.New(), 1)

	h.unregister(c)
	h.unregister(c) // must not panic by closing the channel twice

	h.Send(c.userID, Event{Type: EventPosition}) // must not panic on a closed channel
}
