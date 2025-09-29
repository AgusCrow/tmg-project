"use client"

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'

interface UseSocketOptions {
  autoConnect?: boolean
}

interface SocketMessage {
  type: string
  data: any
  timestamp: string
}

export function useSocket(options: UseSocketOptions = {}) {
  const { autoConnect = true } = options
  const socketRef = useRef<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [onlineUsers, setOnlineUsers] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  // Conectar al socket
  const connect = (token: string) => {
    if (socketRef.current?.connected) {
      return
    }

    try {
      socketRef.current = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3000', {
        path: '/api/socketio',
        auth: {
          token
        },
        transports: ['websocket', 'polling']
      })

      const socket = socketRef.current

      // Eventos de conexión
      socket.on('connect', () => {
        console.log('Connected to socket server')
        setIsConnected(true)
        setError(null)
      })

      socket.on('disconnect', () => {
        console.log('Disconnected from socket server')
        setIsConnected(false)
      })

      socket.on('connect_error', (err) => {
        console.error('Socket connection error:', err)
        setError(err.message)
        setIsConnected(false)
      })

      // Eventos de usuarios
      socket.on('online_users', (users: any[]) => {
        setOnlineUsers(users.map((u: any) => u.userId))
      })

      socket.on('user_online', (data: { userId: string, username: string }) => {
        setOnlineUsers(prev => [...prev, data.userId])
      })

      socket.on('user_offline', (data: { userId: string, username: string }) => {
        setOnlineUsers(prev => prev.filter(id => id !== data.userId))
      })

      // Eventos de grupo
      socket.on('user_joined_group', (data: { userId: string, username: string, groupId: string }) => {
        console.log(`User ${data.username} joined group ${data.groupId}`)
      })

      socket.on('user_left_group', (data: { userId: string, username: string, groupId: string }) => {
        console.log(`User ${data.username} left group ${data.groupId}`)
      })

      // Eventos de actividad
      socket.on('user_activity_updated', (data: { userId: string, username: string, activity: string, groupId: string }) => {
        console.log(`User ${data.username} activity updated: ${data.activity}`)
      })

      socket.on('user_status_updated', (data: { userId: string, username: string, mood?: number, socialBattery?: number, groupId: string }) => {
        console.log(`User ${data.username} status updated`)
      })

      // Eventos de tareas
      socket.on('task_update', (data: SocketMessage) => {
        console.log('Task update received:', data)
      })

      // Eventos de chat
      socket.on('new_chat_message', (data: { groupId: string, message: any }) => {
        console.log('New chat message:', data)
      })

      // Eventos de error
      socket.on('error', (data: { message: string }) => {
        console.error('Socket error:', data.message)
        setError(data.message)
      })

      // Mensaje de conexión exitosa
      socket.on('connected', (data: { message: string, userId: string, username: string }) => {
        console.log(data.message)
      })

    } catch (err) {
      console.error('Failed to create socket connection:', err)
      setError('Failed to connect to socket server')
    }
  }

  // Desconectar del socket
  const disconnect = () => {
    if (socketRef.current) {
      socketRef.current.disconnect()
      socketRef.current = null
      setIsConnected(false)
    }
  }

  // Unirse a un grupo
  const joinGroup = (groupId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('join_group', groupId)
    }
  }

  // Dejar un grupo
  const leaveGroup = (groupId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('leave_group', groupId)
    }
  }

  // Actualizar actividad del usuario
  const updateActivity = (activity: string, groupId?: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('update_activity', { activity, groupId })
    }
  }

  // Actualizar estado del usuario (estado de ánimo, batería social)
  const updateUserStatus = (status: { mood?: number, socialBattery?: number }) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('update_user_status', status)
    }
  }

  // Enviar mensaje de chat
  const sendChatMessage = (groupId: string, message: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('chat_message', { groupId, message })
    }
  }

  // Limpiar conexión al desmontar
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect()
      }
    }
  }, [])

  return {
    isConnected,
    onlineUsers,
    error,
    connect,
    disconnect,
    joinGroup,
    leaveGroup,
    updateActivity,
    updateUserStatus,
    sendChatMessage
  }
}