package main

import (
	"context"
	"log"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
)

// commandTopicFilter matches every device's command topic; the backend keeps
// one retained command per device there.
const commandTopicFilter = "sim/devices/+/command"

// newMQTTClient builds the simulator's MQTT client without connecting it.
// Every command message is passed to onCommand.
func newMQTTClient(cfg Config, onCommand mqtt.MessageHandler) mqtt.Client {
	opts := mqtt.NewClientOptions().
		AddBroker(cfg.MQTTBrokerURL).
		SetClientID(cfg.ClientID).
		SetAutoReconnect(true).
		// Keep retrying the first connection too, so the simulator doesn't
		// crash if it starts a moment before Mosquitto is listening.
		SetConnectRetry(true).
		SetConnectRetryInterval(2 * time.Second).
		// Subscribe on every (re)connect: with a clean session the broker
		// drops our subscription when the connection is lost. Resubscribing
		// also makes the broker replay every retained command, which is how
		// the simulator recovers the full state after a restart.
		SetOnConnectHandler(func(c mqtt.Client) {
			subscribeCommands(c, onCommand)
		}).
		SetConnectionLostHandler(func(_ mqtt.Client, err error) {
			log.Printf("simulator: connection lost: %v (reconnecting)", err)
		})

	return mqtt.NewClient(opts)
}

func subscribeCommands(c mqtt.Client, onCommand mqtt.MessageHandler) {
	token := c.Subscribe(commandTopicFilter, 1, onCommand)
	if !token.WaitTimeout(10 * time.Second) {
		log.Printf("simulator: timed out subscribing to %s", commandTopicFilter)
		return
	}
	if err := token.Error(); err != nil {
		log.Printf("simulator: could not subscribe to %s: %v", commandTopicFilter, err)
		return
	}
	log.Printf("simulator: subscribed to %s", commandTopicFilter)
}

// connect blocks until the client is connected, or until ctx is cancelled
// (e.g. Ctrl+C while the broker is still unreachable).
func connect(ctx context.Context, client mqtt.Client) error {
	token := client.Connect()
	select {
	case <-token.Done():
		return token.Error()
	case <-ctx.Done():
		return ctx.Err()
	}
}
