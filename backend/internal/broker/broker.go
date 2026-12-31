// Package broker opens the backend's single MQTT connection. Every package
// that talks MQTT (telemetry for incoming positions, simcontrol for outgoing
// simulator commands) shares this one client.
package broker

import (
	"log"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
)

// Connect connects to the MQTT broker at brokerURL (e.g.
// "tcp://mosquitto:1883") and blocks until the connection is up.
//
// onConnect runs after the first connection AND after every automatic
// reconnect. Subscriptions must be made there: with a clean session the
// broker forgets them when the connection drops, so subscribing only once
// at startup would silently stop all incoming messages after a broker
// restart.
func Connect(brokerURL, clientID string, onConnect func(mqtt.Client)) (mqtt.Client, error) {
	opts := mqtt.NewClientOptions().
		AddBroker(brokerURL).
		SetClientID(clientID).
		SetAutoReconnect(true).
		// Keep retrying the first connection too, so the backend doesn't
		// crash if it starts a moment before Mosquitto is listening.
		SetConnectRetry(true).
		SetConnectRetryInterval(2 * time.Second).
		SetOnConnectHandler(onConnect).
		SetConnectionLostHandler(func(_ mqtt.Client, err error) {
			log.Printf("broker: connection lost: %v (reconnecting)", err)
		})

	client := mqtt.NewClient(opts)
	token := client.Connect()
	token.Wait()
	if err := token.Error(); err != nil {
		return nil, err
	}
	return client, nil
}
