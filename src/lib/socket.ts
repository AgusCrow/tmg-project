import { Server, Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import { db } from '@/lib/db'
import { getMQTTService } from '@/lib/mqtt'

interface AuthenticatedSocket extends Socket {
  userId?: string
  username?: string
}

interface UserSession {
  userId: string
  username: string
  socketId: string
  groupId?: string
}

// Almacenamiento de sesiones de usuario activas
const userSessions = new Map<string, UserSession>()

export const setupSocket = (io: Server) => {
  // Middleware de autenticación
  io.use((socket: AuthenticatedSocket, next) => {
    const token = socket.handshake.auth.token

    if (!token) {
      return next(new Error('Authentication error'))
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any
      socket.userId = decoded.userId
      socket.username = decoded.username
      next()
    } catch (error) {
      next(new Error('Authentication error'))
    }
  })

  io.on('connection', async (socket: AuthenticatedSocket) => {
    console.log(`User ${socket.username} connected with socket ID: ${socket.id}`)

    if (!socket.userId) {
      socket.disconnect()
      return
    }

    try {
      // Actualizar estado del usuario a en línea
      await db.user.update({
        where: { id: socket.userId },
        data: { 
          isOnline: true,
          lastActivity: new Date()
        }
      })

      // Crear sesión de usuario
      const userSession: UserSession = {
        userId: socket.userId,
        username: socket.username!,
        socketId: socket.id
      }
      userSessions.set(socket.userId, userSession)

      // Notificar a otros usuarios que este usuario está en línea
      socket.broadcast.emit('user_online', {
        userId: socket.userId,
        username: socket.username
      })

      // Unirse a grupos del usuario
      const userGroups = await db.groupMember.findMany({
        where: { userId: socket.userId },
        include: {
          group: true
        }
      })

      userGroups.forEach(({ group }) => {
        socket.join(`group:${group.id}`)
        
        // Suscribirse a tópicos MQTT del grupo
        const mqttService = getMQTTService()
        mqttService.subscribeToGroup(group.id, {
          onTaskUpdate: (data) => {
            socket.to(`group:${group.id}`).emit('task_update', data)
          },
          onUserActivity: (data) => {
            socket.to(`group:${group.id}`).emit('user_activity', data)
          },
          onGroupUpdate: (data) => {
            socket.to(`group:${group.id}`).emit('group_update', data)
          },
          onChatMessage: (data) => {
            socket.to(`group:${group.id}`).emit('chat_message', data)
          }
        })
      })

      // Enviar lista de usuarios en línea
      const onlineUsers = Array.from(userSessions.values()).map(session => ({
        userId: session.userId,
        username: session.username
      }))
      socket.emit('online_users', onlineUsers)

    } catch (error) {
      console.error('Error setting up user session:', error)
      socket.disconnect()
    }

    // Manejar unión a un grupo específico
    socket.on('join_group', async (groupId: string) => {
      try {
        // Verificar que el usuario es miembro del grupo
        const groupMember = await db.groupMember.findUnique({
          where: {
            groupId_userId: {
              groupId,
              userId: socket.userId!
            }
          }
        })

        if (groupMember) {
          socket.join(`group:${groupId}`)
          
          // Actualizar sesión del usuario
          const session = userSessions.get(socket.userId)
          if (session) {
            session.groupId = groupId
          }

          // Notificar al grupo que el usuario se unió
          socket.to(`group:${groupId}`).emit('user_joined_group', {
            userId: socket.userId,
            username: socket.username,
            groupId
          })

          console.log(`User ${socket.username} joined group ${groupId}`)
        }
      } catch (error) {
        console.error('Error joining group:', error)
        socket.emit('error', { message: 'Failed to join group' })
      }
    })

    // Manejar abandono de grupo
    socket.on('leave_group', (groupId: string) => {
      socket.leave(`group:${groupId}`)
      
      const session = userSessions.get(socket.userId)
      if (session && session.groupId === groupId) {
        session.groupId = undefined
      }

      socket.to(`group:${groupId}`).emit('user_left_group', {
        userId: socket.userId,
        username: socket.username,
        groupId
      })

      console.log(`User ${socket.username} left group ${groupId}`)
    })

    // Manejar actualización de actividad de usuario
    socket.on('update_activity', async (data: { activity: string, groupId?: string }) => {
      try {
        const { activity, groupId } = data

        // Actualizar en la base de datos
        if (groupId) {
          await db.groupMember.updateMany({
            where: {
              groupId,
              userId: socket.userId!
            },
            data: {
              currentTask: activity,
              lastSeen: new Date()
            }
          })
        }

        // Actualizar sesión
        const session = userSessions.get(socket.userId)
        if (session) {
          session.groupId = groupId
        }

        // Notificar a otros miembros del grupo
        if (groupId) {
          socket.to(`group:${groupId}`).emit('user_activity_updated', {
            userId: socket.userId,
            username: socket.username,
            activity,
            groupId
          })

          // Publicar en MQTT
          const mqttService = getMQTTService()
          mqttService.publishUserActivity(groupId, socket.userId!, activity)
        }

      } catch (error) {
        console.error('Error updating activity:', error)
        socket.emit('error', { message: 'Failed to update activity' })
      }
    })

    // Manejar actualización de estado de ánimo o batería social
    socket.on('update_user_status', async (data: { mood?: number, socialBattery?: number }) => {
      try {
        const { mood, socialBattery } = data

        const updateData: any = {}
        if (mood !== undefined) updateData.mood = mood
        if (socialBattery !== undefined) updateData.socialBattery = socialBattery

        await db.user.update({
          where: { id: socket.userId! },
          data: updateData
        })

        // Notificar a otros usuarios en los mismos grupos
        const userGroups = await db.groupMember.findMany({
          where: { userId: socket.userId! },
          select: { groupId: true }
        })

        userGroups.forEach(({ groupId }) => {
          socket.to(`group:${groupId}`).emit('user_status_updated', {
            userId: socket.userId,
            username: socket.username,
            mood,
            socialBattery,
            groupId
          })
        })

      } catch (error) {
        console.error('Error updating user status:', error)
        socket.emit('error', { message: 'Failed to update status' })
      }
    })

    // Manejar mensajes de chat
    socket.on('chat_message', async (data: { groupId: string, message: string }) => {
      try {
        const { groupId, message } = data

        // Verificar que el usuario es miembro del grupo
        const groupMember = await db.groupMember.findUnique({
          where: {
            groupId_userId: {
              groupId,
              userId: socket.userId!
            }
          }
        })

        if (!groupMember) {
          socket.emit('error', { message: 'You are not a member of this group' })
          return
        }

        // Guardar mensaje en la base de datos
        const chatMessage = await db.chatMessage.create({
          data: {
            groupId,
            userId: socket.userId!,
            message
          },
          include: {
            user: {
              select: {
                id: true,
                username: true,
                name: true,
                avatar: true
              }
            }
          }
        })

        // Enviar a todos los miembros del grupo
        io.to(`group:${groupId}`).emit('new_chat_message', {
          groupId,
          message: chatMessage
        })

        // Publicar en MQTT
        const mqttService = getMQTTService()
        mqttService.publishChatMessage(groupId, chatMessage)

      } catch (error) {
        console.error('Error sending chat message:', error)
        socket.emit('error', { message: 'Failed to send message' })
      }
    })

    // Manejar desconexión
    socket.on('disconnect', async () => {
      console.log(`User ${socket.username} disconnected`)

      try {
        // Actualizar estado del usuario a fuera de línea
        await db.user.update({
          where: { id: socket.userId! },
          data: { 
            isOnline: false,
            lastActivity: new Date()
          }
        })

        // Eliminar sesión de usuario
        userSessions.delete(socket.userId!)

        // Notificar a otros usuarios
        socket.broadcast.emit('user_offline', {
          userId: socket.userId,
          username: socket.username
        })

        // Notificar a grupos que el usuario se fue
        const userGroups = await db.groupMember.findMany({
          where: { userId: socket.userId! },
          select: { groupId: true }
        })

        userGroups.forEach(({ groupId }) => {
          socket.to(`group:${groupId}`).emit('user_left_group', {
            userId: socket.userId,
            username: socket.username,
            groupId
          })
        })

      } catch (error) {
        console.error('Error handling disconnect:', error)
      }
    })

    // Enviar mensaje de bienvenida
    socket.emit('connected', {
      message: 'Connected to TMG successfully',
      userId: socket.userId,
      username: socket.username
    })
  })
}

// Funciones de utilidad para gestionar usuarios en línea
export function getOnlineUsers(): UserSession[] {
  return Array.from(userSessions.values())
}

export function getUserSession(userId: string): UserSession | undefined {
  return userSessions.get(userId)
}

export function isUserOnline(userId: string): boolean {
  return userSessions.has(userId)
}