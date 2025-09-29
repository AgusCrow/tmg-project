import { NextRequest, NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'
import { db } from '@/lib/db'

interface RouteParams {
  params: { id: string }
}

// PUT /api/tasks/[id] - Actualizar una tarea
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string }
    
    const { status, assignedToUserId } = await request.json()
    const taskId = params.id

    // Obtener la tarea actual
    const existingTask = await db.task.findUnique({
      where: { id: taskId },
      include: {
        group: true
      }
    })

    if (!existingTask) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      )
    }

    // Verificar que el usuario es miembro del grupo
    const groupMember = await db.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: existingTask.groupId,
          userId: decoded.userId
        }
      }
    })

    if (!groupMember) {
      return NextResponse.json(
        { error: 'User is not a member of this group' },
        { status: 403 }
      )
    }

    // Calcular XP si se completa la tarea
    let xpGained = 0
    let updatedUser = null

    if (status === 'COMPLETED' && existingTask.status !== 'COMPLETED') {
      xpGained = existingTask.xpValue
      
      // Si hay fecha límite, dar bonificación por completar a tiempo
      if (existingTask.dueDate) {
        const now = new Date()
        const dueDate = new Date(existingTask.dueDate)
        if (now <= dueDate) {
          xpGained = Math.floor(xpGained * 1.5) // 50% de bonificación
        }
      }

      // Actualizar XP del usuario
      updatedUser = await db.user.update({
        where: { id: decoded.userId },
        data: {
          xp: {
            increment: xpGained
          },
          // Calcular nuevo nivel (cada 100 XP = 1 nivel)
          level: {
            set: Math.floor((existingTask.assignedToUserId ? 
              (await db.user.findUnique({ where: { id: existingTask.assignedToUserId } }))?.xp || 0 : 
              (await db.user.findUnique({ where: { id: decoded.userId } }))?.xp || 0) + xpGained) / 100 + 1
          }
        }
      })
    }

    // Actualizar la tarea
    const updatedTask = await db.task.update({
      where: { id: taskId },
      data: {
        status,
        assignedToUserId,
        completedByUserId: status === 'COMPLETED' ? decoded.userId : null,
        completedAt: status === 'COMPLETED' ? new Date() : null
      },
      include: {
        assignedToUser: {
          select: {
            id: true,
            username: true,
            name: true,
            avatar: true
          }
        },
        completedByUser: {
          select: {
            id: true,
            username: true,
            name: true
          }
        },
        group: {
          select: {
            id: true,
            name: true
          }
        },
        subtasks: true
      }
    })

    return NextResponse.json({
      message: 'Task updated successfully',
      task: updatedTask,
      xpGained,
      updatedUser
    })
  } catch (error) {
    console.error('Update task error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/tasks/[id] - Eliminar una tarea
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string }
    const taskId = params.id

    // Obtener la tarea actual
    const existingTask = await db.task.findUnique({
      where: { id: taskId },
      include: {
        group: true
      }
    })

    if (!existingTask) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      )
    }

    // Verificar que el usuario es miembro del grupo
    const groupMember = await db.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: existingTask.groupId,
          userId: decoded.userId
        }
      }
    })

    if (!groupMember) {
      return NextResponse.json(
        { error: 'User is not a member of this group' },
        { status: 403 }
      )
    }

    // Eliminar subtareas primero
    await db.subTask.deleteMany({
      where: { taskId }
    })

    // Eliminar la tarea
    await db.task.delete({
      where: { id: taskId }
    })

    return NextResponse.json({
      message: 'Task deleted successfully'
    })
  } catch (error) {
    console.error('Delete task error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}