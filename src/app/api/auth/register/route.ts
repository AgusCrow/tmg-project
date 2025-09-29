import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const { username, password, email, name } = await request.json()

    // Validar campos requeridos
    if (!username || !password) {
      return NextResponse.json(
        { error: 'Username and password are required' },
        { status: 400 }
      )
    }

    // Verificar si el usuario ya existe
    const existingUser = await db.user.findUnique({
      where: { username }
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'Username already exists' },
        { status: 400 }
      )
    }

    // Verificar si el email ya existe (si se proporciona)
    if (email) {
      const existingEmail = await db.user.findUnique({
        where: { email }
      })

      if (existingEmail) {
        return NextResponse.json(
          { error: 'Email already exists' },
          { status: 400 }
        )
      }
    }

    // Hashear la contraseña
    const saltRounds = 12
    const passwordHash = await bcrypt.hash(password, saltRounds)

    // Crear el usuario
    const user = await db.user.create({
      data: {
        username,
        passwordHash,
        email,
        name,
        xp: 0,
        level: 1,
        mood: 50.0,
        socialBattery: 50.0,
        isOnline: false
      },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        xp: true,
        level: true,
        mood: true,
        socialBattery: true,
        avatar: true,
        isOnline: true,
        createdAt: true
      }
    })

    return NextResponse.json({
      message: 'User created successfully',
      user
    })
  } catch (error) {
    console.error('Registration error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}