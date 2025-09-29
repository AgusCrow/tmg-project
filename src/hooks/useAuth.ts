"use client"

import { useState, useEffect } from 'react'
import jwt from 'jsonwebtoken'

interface User {
  id: string
  username: string
  email?: string
  name?: string
  xp: number
  level: number
  mood: number
  socialBattery: number
  avatar?: string
  isOnline: boolean
}

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
}

export function useAuth() {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: true
  })

  // Verificar token almacenado al cargar
  useEffect(() => {
    const token = localStorage.getItem('tmg_token')
    const userStr = localStorage.getItem('tmg_user')

    if (token && userStr) {
      try {
        // Verificar que el token no ha expirado
        const decoded = jwt.decode(token) as any
        if (decoded && decoded.exp > Date.now() / 1000) {
          const user = JSON.parse(userStr)
          setAuthState({
            user,
            token,
            isAuthenticated: true,
            isLoading: false
          })
        } else {
          // Token expirado, limpiar almacenamiento
          localStorage.removeItem('tmg_token')
          localStorage.removeItem('tmg_user')
          setAuthState(prev => ({ ...prev, isLoading: false }))
        }
      } catch (error) {
        console.error('Error parsing stored user data:', error)
        localStorage.removeItem('tmg_token')
        localStorage.removeItem('tmg_user')
        setAuthState(prev => ({ ...prev, isLoading: false }))
      }
    } else {
      setAuthState(prev => ({ ...prev, isLoading: false }))
    }
  }, [])

  // Iniciar sesión
  const login = async (username: string, password: string) => {
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Login failed')
      }

      // Guardar token y usuario en localStorage
      localStorage.setItem('tmg_token', data.token)
      localStorage.setItem('tmg_user', JSON.stringify(data.user))

      setAuthState({
        user: data.user,
        token: data.token,
        isAuthenticated: true,
        isLoading: false
      })

      return { success: true, data }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Login failed'
      return { success: false, error: errorMessage }
    }
  }

  // Registrarse
  const register = async (userData: {
    username: string
    password: string
    email?: string
    name?: string
  }) => {
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(userData)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Registration failed')
      }

      return { success: true, data }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Registration failed'
      return { success: false, error: errorMessage }
    }
  }

  // Cerrar sesión
  const logout = () => {
    localStorage.removeItem('tmg_token')
    localStorage.removeItem('tmg_user')
    setAuthState({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false
    })
  }

  // Actualizar datos del usuario
  const updateUser = (userData: Partial<User>) => {
    if (authState.user) {
      const updatedUser = { ...authState.user, ...userData }
      localStorage.setItem('tmg_user', JSON.stringify(updatedUser))
      setAuthState(prev => ({
        ...prev,
        user: updatedUser
      }))
    }
  }

  // Obtener token para solicitudes API
  const getAuthHeader = () => {
    if (authState.token) {
      return `Bearer ${authState.token}`
    }
    return null
  }

  // Realizar solicitud autenticada
  const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
    const headers = {
      ...options.headers,
      'Authorization': getAuthHeader(),
      'Content-Type': 'application/json'
    }

    const response = await fetch(url, {
      ...options,
      headers
    })

    if (response.status === 401) {
      // Token inválido o expirado
      logout()
      throw new Error('Session expired')
    }

    return response
  }

  return {
    ...authState,
    login,
    register,
    logout,
    updateUser,
    getAuthHeader,
    fetchWithAuth
  }
}