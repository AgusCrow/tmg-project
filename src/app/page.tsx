"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Users, Trophy, Plus, Check, X, MessageSquare, Settings } from "lucide-react"
import { useAuth } from "@/hooks/useAuth"
import { useSocket } from "@/hooks/useSocket"
import { AuthForm } from "@/components/auth/AuthForm"

interface User {
  id: string
  username: string
  name?: string
  xp: number
  level: number
  mood: number
  socialBattery: number
  avatar?: string
  isOnline: boolean
  currentActivity?: string
}

interface Task {
  id: string
  title: string
  description?: string
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT"
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "OVERDUE"
  dueDate?: string
  xpValue: number
  category?: string
  assignedToUser?: User
}

export default function Home() {
  const { isAuthenticated, user, token, logout, updateUser, fetchWithAuth } = useAuth()
  const { connect, isConnected, updateActivity, updateUserStatus } = useSocket()
  
  const [users, setUsers] = useState<User[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Conectar al socket cuando el usuario está autenticado
  useEffect(() => {
    if (isAuthenticated && token) {
      connect(token)
    }
  }, [isAuthenticated, token, connect])

  // Cargar datos iniciales
  useEffect(() => {
    if (isAuthenticated && user) {
      loadUserData()
    }
  }, [isAuthenticated, user])

  const loadUserData = async () => {
    setIsLoading(true)
    try {
      // Cargar grupos del usuario
      const groupsResponse = await fetchWithAuth('/api/groups')
      if (groupsResponse.ok) {
        const groupsData = await groupsResponse.json()
        
        if (groupsData.groups.length > 0) {
          const firstGroup = groupsData.groups[0]
          setSelectedGroup(firstGroup.id)
          
          // Cargar miembros del grupo
          const groupUsers = firstGroup.members.map((member: any) => ({
            id: member.user.id,
            username: member.user.username,
            name: member.user.name,
            xp: member.user.xp,
            level: member.user.level,
            mood: member.user.mood,
            socialBattery: member.user.socialBattery,
            avatar: member.user.avatar,
            isOnline: member.user.isOnline,
            currentActivity: member.currentTask
          }))
          setUsers(groupUsers)
        }
      }

      // Cargar tareas
      const tasksResponse = await fetchWithAuth('/api/tasks')
      if (tasksResponse.ok) {
        const tasksData = await tasksResponse.json()
        setTasks(tasksData.tasks)
      }
    } catch (error) {
      console.error('Error loading user data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "LOW": return "bg-green-100 text-green-800"
      case "MEDIUM": return "bg-yellow-100 text-yellow-800"
      case "HIGH": return "bg-orange-100 text-orange-800"
      case "URGENT": return "bg-red-100 text-red-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "COMPLETED": return "bg-green-100 text-green-800"
      case "IN_PROGRESS": return "bg-blue-100 text-blue-800"
      case "PENDING": return "bg-gray-100 text-gray-800"
      case "OVERDUE": return "bg-red-100 text-red-800"
      case "CANCELLED": return "bg-gray-100 text-gray-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const completeTask = async (taskId: string) => {
    try {
      const response = await fetchWithAuth(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'COMPLETED' })
      })

      if (response.ok) {
        const data = await response.json()
        
        // Actualizar tareas localmente
        setTasks(tasks.map(task => 
          task.id === taskId 
            ? { ...task, status: "COMPLETED" as const }
            : task
        ))

        // Actualizar XP del usuario si se ganó XP
        if (data.xpGained && user) {
          const updatedUser = { ...user, xp: user.xp + data.xpGained }
          updateUser(updatedUser)
        }
      }
    } catch (error) {
      console.error('Error completing task:', error)
    }
  }

  const handleUpdateMood = (value: number) => {
    if (user) {
      const updatedUser = { ...user, mood: value }
      updateUser(updatedUser)
      updateUserStatus({ mood: value })
    }
  }

  const handleUpdateSocialBattery = (value: number) => {
    if (user) {
      const updatedUser = { ...user, socialBattery: value }
      updateUser(updatedUser)
      updateUserStatus({ socialBattery: value })
    }
  }

  const handleUpdateActivity = (activity: string) => {
    if (user && selectedGroup) {
      updateActivity(activity, selectedGroup)
      
      // Actualizar localmente
      setUsers(users.map(u => 
        u.id === user.id 
          ? { ...u, currentActivity: activity }
          : u
      ))
    }
  }

  // Si no está autenticado, mostrar formulario de autenticación
  if (!isAuthenticated) {
    return <AuthForm />
  }

  // Si está cargando, mostrar indicador de carga
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando TMG...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <header className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-gray-900">TMG</h1>
              <p className="text-gray-600">Task Manager Gamified</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="font-semibold">{user?.name || user?.username}</p>
                <p className="text-sm text-gray-600">Nivel {user?.level}</p>
              </div>
              <Avatar>
                <AvatarImage src={user?.avatar} />
                <AvatarFallback>{user?.name?.charAt(0) || user?.username?.charAt(0)}</AvatarFallback>
              </Avatar>
              <Button variant="outline" onClick={logout}>
                Cerrar Sesión
              </Button>
            </div>
          </div>
          
          {/* Estado de conexión */}
          <div className="flex items-center gap-2 mt-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className="text-sm text-gray-600">
              {isConnected ? 'Conectado en tiempo real' : 'Desconectado'}
            </span>
          </div>
        </header>

        {selectedGroup ? (
          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="overview">Vista General</TabsTrigger>
              <TabsTrigger value="tasks">Tareas</TabsTrigger>
              <TabsTrigger value="admin">Administración</TabsTrigger>
            </TabsList>

            {/* Vista General */}
            <TabsContent value="overview" className="space-y-6">
              {/* Cards de Miembros */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {users.map((userCard) => (
                  <Card key={userCard.id} className={`relative ${userCard.isOnline ? 'border-green-200' : 'border-gray-200'}`}>
                    {userCard.isOnline && (
                      <div className="absolute top-2 right-2 w-3 h-3 bg-green-500 rounded-full"></div>
                    )}
                    <CardHeader className="pb-3">
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarImage src={userCard.avatar} />
                          <AvatarFallback>{userCard.name?.charAt(0) || userCard.username?.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <CardTitle className="text-lg">{userCard.name || userCard.username}</CardTitle>
                          <p className="text-sm text-gray-600">Nivel {userCard.level}</p>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Estado de ánimo y batería social (solo visible para el usuario actual) */}
                      {userCard.id === user?.id && (
                        <div className="space-y-3">
                          <div>
                            <div className="flex justify-between text-sm mb-1">
                              <span>Estado de ánimo</span>
                              <span>{Math.round(userCard.mood)}%</span>
                            </div>
                            <Progress value={userCard.mood} className="h-2" />
                            <div className="flex gap-2 mt-2">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={() => handleUpdateMood(Math.max(0, userCard.mood - 10))}
                              >
                                -10%
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleUpdateMood(Math.min(100, userCard.mood + 10))}
                              >
                                +10%
                              </Button>
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-sm mb-1">
                              <span>Batería social</span>
                              <span>{Math.round(userCard.socialBattery)}%</span>
                            </div>
                            <Progress value={userCard.socialBattery} className="h-2" />
                            <div className="flex gap-2 mt-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleUpdateSocialBattery(Math.max(0, userCard.socialBattery - 10))}
                              >
                                -10%
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleUpdateSocialBattery(Math.min(100, userCard.socialBattery + 10))}
                              >
                                +10%
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {/* Actividad actual */}
                      <div className="p-3 bg-gray-50 rounded-lg">
                        <p className="text-sm font-medium mb-1">Actividad actual:</p>
                        <p className="text-sm text-gray-600">{userCard.currentActivity || 'Sin actividad'}</p>
                      </div>

                      {/* XP */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">XP:</span>
                        <Badge variant="secondary">{userCard.xp} XP</Badge>
                      </div>

                      {/* Botones de acción rápida */}
                      {userCard.id === user?.id && (
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            className="flex-1"
                            onClick={() => handleUpdateActivity('Realizando nueva tarea')}
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Nueva
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="flex-1"
                            onClick={() => handleUpdateActivity('Completando tarea')}
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Completar
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="flex-1"
                            onClick={() => handleUpdateActivity('En descanso')}
                          >
                            <X className="w-4 h-4 mr-1" />
                            Descansar
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Ranking del grupo */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Trophy className="w-5 h-5" />
                    Ranking del Grupo
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {users
                      .sort((a, b) => b.xp - a.xp)
                      .map((userCard, index) => (
                        <div key={userCard.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 flex items-center justify-center bg-purple-100 text-purple-800 rounded-full font-bold">
                              {index + 1}
                            </div>
                            <Avatar>
                              <AvatarImage src={userCard.avatar} />
                              <AvatarFallback>{userCard.name?.charAt(0) || userCard.username?.charAt(0)}</AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium">{userCard.name || userCard.username}</p>
                              <p className="text-sm text-gray-600">Nivel {userCard.level}</p>
                            </div>
                          </div>
                          <Badge variant="secondary">{userCard.xp} XP</Badge>
                        </div>
                      ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tareas */}
            <TabsContent value="tasks" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Tareas Pendientes */}
                <Card>
                  <CardHeader>
                    <CardTitle>Tareas Pendientes</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {tasks.filter(task => task.status !== "COMPLETED").map((task) => (
                      <div key={task.id} className="p-4 border rounded-lg">
                        <div className="flex items-start justify-between mb-2">
                          <h3 className="font-medium">{task.title}</h3>
                          <div className="flex gap-2">
                            <Badge className={getPriorityColor(task.priority)}>
                              {task.priority}
                            </Badge>
                            <Badge className={getStatusColor(task.status)}>
                              {task.status}
                            </Badge>
                          </div>
                        </div>
                        {task.description && (
                          <p className="text-sm text-gray-600 mb-2">{task.description}</p>
                        )}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            {task.dueDate && (
                              <span>Fecha límite: {new Date(task.dueDate).toLocaleDateString()}</span>
                            )}
                            <span>+{task.xpValue} XP</span>
                            {task.assignedToUser && (
                              <span>Asignado a: {task.assignedToUser.name || task.assignedToUser.username}</span>
                            )}
                          </div>
                          <Button 
                            size="sm" 
                            onClick={() => completeTask(task.id)}
                            disabled={task.status === "COMPLETED"}
                          >
                            Completar
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* Tareas Completadas */}
                <Card>
                  <CardHeader>
                    <CardTitle>Tareas Completadas</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {tasks.filter(task => task.status === "COMPLETED").map((task) => (
                      <div key={task.id} className="p-4 border rounded-lg bg-green-50">
                        <div className="flex items-start justify-between mb-2">
                          <h3 className="font-medium">{task.title}</h3>
                          <Badge className="bg-green-100 text-green-800">
                            COMPLETADO
                          </Badge>
                        </div>
                        {task.description && (
                          <p className="text-sm text-gray-600 mb-2">{task.description}</p>
                        )}
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span>+{task.xpValue} XP ganados</span>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Administración */}
            <TabsContent value="admin" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Configuración Personal</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="text-center">
                      <p className="text-sm text-gray-600 mb-4">
                        Usa los controles en tu card de usuario para ajustar tu estado de ánimo y batería social.
                      </p>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Estado de ánimo actual:</span>
                          <Badge variant="outline">{Math.round(user?.mood || 0)}%</Badge>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Batería social actual:</span>
                          <Badge variant="outline">{Math.round(user?.socialBattery || 0)}%</Badge>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Acciones del Grupo</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Button className="w-full" variant="outline">
                      <Users className="w-4 h-4 mr-2" />
                      Invitar miembro
                    </Button>
                    <Button className="w-full" variant="outline">
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Abrir chat del grupo
                    </Button>
                    <Button className="w-full" variant="outline">
                      <Settings className="w-4 h-4 mr-2" />
                      Configuración del grupo
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        ) : (
          <Card>
            <CardContent className="text-center py-12">
              <p className="text-gray-600 mb-4">No tienes ningún grupo todavía.</p>
              <Button>Crea tu primer grupo</Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}