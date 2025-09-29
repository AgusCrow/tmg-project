import * as mqtt from 'mqtt'

interface MQTTConfig {
  brokerUrl: string
  username?: string
  password?: string
  clientId?: string
}

interface MQTTMessage {
  topic: string
  message: any
}

class MQTTService {
  private client: mqtt.MqttClient | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectInterval = 5000
  private subscriptions: Set<string> = new Set()
  private messageHandlers: Map<string, ((message: any) => void)[]> = new Map()

  constructor(private config: MQTTConfig) {
    this.connect()
  }

  private connect() {
    try {
      this.client = mqtt.connect(this.config.brokerUrl, {
        username: this.config.username,
        password: this.config.password,
        clientId: this.config.clientId || `tmg_client_${Date.now()}`,
        clean: true,
        reconnectPeriod: this.reconnectInterval,
        connectTimeout: 30000
      })

      this.client.on('connect', () => {
        console.log('Connected to MQTT broker')
        this.reconnectAttempts = 0
        
        // Re-subscribir a todos los tópicos
        this.subscriptions.forEach(topic => {
          this.subscribe(topic)
        })
      })

      this.client.on('message', (topic: string, message: Buffer) => {
        try {
          const data = JSON.parse(message.toString())
          this.handleMessage(topic, data)
        } catch (error) {
          console.error('Error parsing MQTT message:', error)
        }
      })

      this.client.on('error', (error) => {
        console.error('MQTT error:', error)
      })

      this.client.on('close', () => {
        console.log('MQTT connection closed')
        this.handleReconnect()
      })

      this.client.on('offline', () => {
        console.log('MQTT client offline')
      })

    } catch (error) {
      console.error('Failed to connect to MQTT broker:', error)
      this.handleReconnect()
    }
  }

  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++
      console.log(`Attempting to reconnect... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`)
      
      setTimeout(() => {
        this.connect()
      }, this.reconnectInterval)
    } else {
      console.error('Max reconnection attempts reached')
    }
  }

  private handleMessage(topic: string, data: any) {
    const handlers = this.messageHandlers.get(topic)
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data)
        } catch (error) {
          console.error('Error in MQTT message handler:', error)
        }
      })
    }
  }

  subscribe(topic: string, handler?: (message: any) => void) {
    if (!this.client) {
      console.error('MQTT client not connected')
      return
    }

    this.client.subscribe(topic, (error) => {
      if (error) {
        console.error(`Failed to subscribe to topic ${topic}:`, error)
      } else {
        console.log(`Subscribed to topic: ${topic}`)
        this.subscriptions.add(topic)
        
        if (handler) {
          this.addHandler(topic, handler)
        }
      }
    })
  }

  unsubscribe(topic: string) {
    if (!this.client) {
      console.error('MQTT client not connected')
      return
    }

    this.client.unsubscribe(topic, (error) => {
      if (error) {
        console.error(`Failed to unsubscribe from topic ${topic}:`, error)
      } else {
        console.log(`Unsubscribed from topic: ${topic}`)
        this.subscriptions.delete(topic)
        this.messageHandlers.delete(topic)
      }
    })
  }

  publish(topic: string, message: any, options?: mqtt.IClientPublishOptions) {
    if (!this.client) {
      console.error('MQTT client not connected')
      return
    }

    try {
      const payload = JSON.stringify(message)
      this.client.publish(topic, payload, options, (error) => {
        if (error) {
          console.error(`Failed to publish to topic ${topic}:`, error)
        } else {
          console.log(`Published to topic: ${topic}`)
        }
      })
    } catch (error) {
      console.error('Error publishing MQTT message:', error)
    }
  }

  private addHandler(topic: string, handler: (message: any) => void) {
    if (!this.messageHandlers.has(topic)) {
      this.messageHandlers.set(topic, [])
    }
    this.messageHandlers.get(topic)!.push(handler)
  }

  removeHandler(topic: string, handler: (message: any) => void) {
    const handlers = this.messageHandlers.get(topic)
    if (handlers) {
      const index = handlers.indexOf(handler)
      if (index > -1) {
        handlers.splice(index, 1)
      }
    }
  }

  isConnected(): boolean {
    return this.client?.connected || false
  }

  disconnect() {
    if (this.client) {
      this.client.end(false, () => {
        console.log('MQTT client disconnected')
      })
      this.client = null
    }
  }

  // Métodos de utilidad para TMG
  publishTaskUpdate(groupId: string, taskData: any) {
    this.publish(`tmg/groups/${groupId}/tasks`, {
      type: 'TASK_UPDATE',
      data: taskData,
      timestamp: new Date().toISOString()
    })
  }

  publishUserActivity(groupId: string, userId: string, activity: string) {
    this.publish(`tmg/groups/${groupId}/activities`, {
      type: 'USER_ACTIVITY',
      userId,
      activity,
      timestamp: new Date().toISOString()
    })
  }

  publishGroupUpdate(groupId: string, updateData: any) {
    this.publish(`tmg/groups/${groupId}/updates`, {
      type: 'GROUP_UPDATE',
      data: updateData,
      timestamp: new Date().toISOString()
    })
  }

  publishChatMessage(groupId: string, messageData: any) {
    this.publish(`tmg/groups/${groupId}/chat`, {
      type: 'CHAT_MESSAGE',
      data: messageData,
      timestamp: new Date().toISOString()
    })
  }

  subscribeToGroup(groupId: string, handlers: {
    onTaskUpdate?: (data: any) => void
    onUserActivity?: (data: any) => void
    onGroupUpdate?: (data: any) => void
    onChatMessage?: (data: any) => void
  }) {
    // Suscribirse a todos los tópicos del grupo
    this.subscribe(`tmg/groups/${groupId}/tasks`, handlers.onTaskUpdate)
    this.subscribe(`tmg/groups/${groupId}/activities`, handlers.onUserActivity)
    this.subscribe(`tmg/groups/${groupId}/updates`, handlers.onGroupUpdate)
    this.subscribe(`tmg/groups/${groupId}/chat`, handlers.onChatMessage)
  }

  unsubscribeFromGroup(groupId: string) {
    this.unsubscribe(`tmg/groups/${groupId}/tasks`)
    this.unsubscribe(`tmg/groups/${groupId}/activities`)
    this.unsubscribe(`tmg/groups/${groupId}/updates`)
    this.unsubscribe(`tmg/groups/${groupId}/chat`)
  }
}

// Crear instancia única del servicio MQTT
let mqttService: MQTTService | null = null

export function getMQTTService(): MQTTService {
  if (!mqttService) {
    mqttService = new MQTTService({
      brokerUrl: process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883',
      username: process.env.MQTT_USERNAME || undefined,
      password: process.env.MQTT_PASSWORD || undefined
    })
  }
  return mqttService
}

export function disconnectMQTT() {
  if (mqttService) {
    mqttService.disconnect()
    mqttService = null
  }
}

export default MQTTService