import { NextRequest, NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'
import { db } from '@/lib/db'

// GET /api/tasks - Obtener tareas del usuario
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string }

    const { searchParams } = new URL(request.url)
    const groupId = searchParams.get('groupId')
    const status = searchParams.get('status')

    // Construir filtro
    const where: any = {}
    
    if (groupId) {
      where.groupId = groupId
    } else {
      // Si no se especifica grupo, obtener tareas de todos los grupos del usuario
      where.group = {
        members: {
          some: {
            userId: decoded.userId
          }
        }
      }
    }

    if (status) {
      where.status = status
    }

    const tasks = await db.task.findMany({
      where,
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
      },
      orderBy: [
        { priority: 'desc' },
        { dueDate: 'asc' },
        { createdAt: 'desc' }
      ]
    })

    return NextResponse.json({ tasks })
  } catch (error) {
    console.error('Get tasks error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/tasks - Crear una nueva tarea
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string }
    
    const {
      title,
      description,
      groupId,
      assignedToUserId,
      priority = 'MEDIUM',
      dueDate,
      isRecurring = false,
      recurringSchedule,
      xpValue = 10,
      category
    } = await request.json()

    if (!title || !groupId) {
      return NextResponse.json(
        { error: 'Title and group are required' },
        { status: 400 }
      )
    }

    // Verificar que el usuario es miembro del grupo
    const groupMember = await db.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId,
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

    // Si se asigna a otro usuario, verificar que es miembro del grupo
    if (assignedToUserId) {
      const assignedMember = await db.groupMember.findUnique({
        where: {
          groupId_userId: {
            groupId,
            userId: assignedToUserId
          }
        }
      })

      if (!assignedMember) {
        return NextResponse.json(
          { error: 'Assigned user is not a member of this group' },
          { status: 400 }
        )
      }
    }

    // Crear la tarea
    const task = await db.task.create({
      data: {
        title,
        description,
        groupId,
        assignedToUserId,
        priority,
        dueDate: dueDate ? new Date(dueDate) : null,
        isRecurring,
        recurringSchedule,
        xpValue,
        category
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
        group: {
          select: {
            id: true,
            name: true
          }
        }
      }
    })

    return NextResponse.json({
      message: 'Task created successfully',
      task
    })
  } catch (error) {
    console.error('Create task error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}