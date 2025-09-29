# TMG - Task Manager Gamified

Una aplicación web de gestión de tareas colaborativa con sistema de gamificación, comunicación en tiempo real y actualizaciones automáticas.

## Características Principales

### 🎮 Gamificación
- **Sistema de XP y Niveles**: Los usuarios ganan puntos de experiencia al completar tareas
- **Ranking de Grupo**: Clasificación en tiempo real de los miembros por XP
- **Bonificaciones por Tiempo**: Completar tareas antes de la fecha límite otorga XP extra

### 👥 Gestión de Colaboración
- **Grupos de 1-4 miembros**: Creación y gestión de grupos pequeños
- **Cards de Miembros**: Visualización individual con estado de actividad
- **Estado de Ánimo y Batería Social**: Indicadores personales ajustables manualmente
- **Actividad en Tiempo Real**: Actualización automática del estado de cada miembro

### 📋 Gestión de Tareas
- **Tareas con Prioridades**: Baja, Media, Alta y Urgente
- **Tareas Recurrentes**: Programación automática de tareas repetitivas
- **Subtareas**: División de tareas en actividades más pequeñas
- **Asignación de Tareas**: Asignar tareas a miembros específicos del grupo

### 🔄 Comunicación en Tiempo Real
- **Socket.IO + MQTT**: Comunicación bidireccional robusta
- **Actualizaciones Instantáneas**: Cambios reflejados inmediatamente en todos los clientes
- **Chat de Grupo**: Mensajería instantánea dentro de cada grupo
- **Notificaciones de Eventos**: Alertas para tareas asignadas, completadas, etc.

### 🔐 Seguridad
- **Autenticación JWT**: Tokens seguros para sesiones de usuario
- **Contraseñas Hasheadas**: Almacenamiento seguro con bcrypt
- **Validación de Datos**: Verificación en servidor para todas las operaciones
- **Conexiones Encriptadas**: TLS/SSL para comunicación segura

## Tecnologías Utilizadas

### Frontend
- **Next.js 15**: Framework React con renderizado del lado del servidor
- **TypeScript**: Tipado estático para mayor robustez
- **Tailwind CSS**: Framework de utilidades para estilos
- **shadcn/ui**: Componentes UI accesibles y personalizables
- **Socket.IO Client**: Comunicación en tiempo real

### Backend
- **Node.js**: Entorno de ejecución JavaScript
- **Express.js**: Framework web para el servidor
- **Socket.IO**: Comunicación en tiempo real bidireccional
- **MQTT**: Protocolo de mensajería ligero y eficiente
- **JWT**: Autenticación basada en tokens

### Base de Datos
- **MySQL**: Sistema de base de datos relacional
- **Prisma ORM**: Mapeo objeto-relacional y gestión de base de datos

### Arquitectura
- **Cliente-Servidor**: Separación clara de responsabilidades
- **Event-Driven**: Arquitectura orientada a eventos
- **Pub/Sub**: Publicación-suscripción para actualizaciones en tiempo real
- **REST API**: Endpoints para operaciones CRUD

## Instalación y Configuración

### Prerrequisitos
- Node.js 18+
- MySQL 8.0+
- MQTT Broker (HiveMQ, Mosquitto, etc.)

### Configuración

1. **Clonar el repositorio**
   ```bash
   git clone <repositorio>
   cd tmg
   ```

2. **Instalar dependencias**
   ```bash
   npm install
   ```

3. **Configurar variables de entorno**
   ```bash
   cp .env.example .env
   ```
   Editar el archivo `.env` con tus configuraciones:
   ```env
   # Database
   DATABASE_URL="mysql://usuario:contraseña@localhost:3306/tmg_db"
   
   # JWT
   JWT_SECRET="tu-secreto-jwt-super-seguro"
   
   # MQTT
   MQTT_BROKER_URL="mqtt://localhost:1883"
   MQTT_USERNAME=""
   MQTT_PASSWORD=""
   
   # NextAuth
   NEXTAUTH_SECRET="tu-secreto-nextauth"
   NEXTAUTH_URL="http://localhost:3000"
   ```

4. **Configurar base de datos**
   ```bash
   # Crear base de datos MySQL
   mysql -u root -p -e "CREATE DATABASE tmg_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   
   # Generar cliente Prisma y empujar esquema
   npx prisma generate
   npx prisma db push
   ```

5. **Iniciar MQTT Broker**
   ```bash
   # Usando Docker (opcional)
   docker run -it -p 1883:1883 -p 9001:9001 eclipse-mosquitto
   ```

6. **Ejecutar aplicación**
   ```bash
   npm run dev
   ```

La aplicación estará disponible en `http://localhost:3000`

## Uso de la Aplicación

### 1. Registro y Autenticación
- Crear una cuenta con usuario y contraseña
- Iniciar sesión para acceder al sistema
- El token JWT se almacena localmente para sesiones persistentes

### 2. Creación de Grupos
- El primer usuario debe crear un grupo
- Invitar a otros miembros (máximo 4 por grupo)
- Cada grupo tiene su propio espacio de tareas y comunicación

### 3. Gestión de Tareas
- Crear tareas con título, descripción, prioridad y fecha límite
- Asignar tareas a miembros del grupo
- Marcar tareas como completadas para ganar XP
- Las tareas recurrentes se activan automáticamente

### 4. Cards de Miembros
- Cada miembro tiene una card personalizada
- Mostrar nombre, nivel, XP y actividad actual
- Estado de ánimo y batería social (ajustables manualmente)
- Botones rápidos para acciones comunes

### 5. Comunicación en Tiempo Real
- Chat integrado para cada grupo
- Actualizaciones instantáneas de estados
- Notificaciones para eventos importantes
- Sincronización automática entre todos los clientes

## API Endpoints

### Autenticación
- `POST /api/auth/register` - Registrar nuevo usuario
- `POST /api/auth/login` - Iniciar sesión

### Grupos
- `GET /api/groups` - Obtener grupos del usuario
- `POST /api/groups` - Crear nuevo grupo

### Tareas
- `GET /api/tasks` - Obtener tareas del usuario
- `POST /api/tasks` - Crear nueva tarea
- `PUT /api/tasks/[id]` - Actualizar tarea
- `DELETE /api/tasks/[id]` - Eliminar tarea

## Eventos de Socket.IO

### Conexión
- `connect` - Conexión exitosa al servidor
- `disconnect` - Desconexión del servidor

### Usuarios
- `user_online` - Usuario se conectó
- `user_offline` - Usuario se desconectó
- `online_users` - Lista de usuarios en línea

### Grupos
- `join_group` - Unirse a un grupo
- `leave_group` - Dejar un grupo
- `user_joined_group` - Usuario se unió al grupo
- `user_left_group` - Usuario dejó el grupo

### Actividades
- `update_activity` - Actualizar actividad del usuario
- `user_activity_updated` - Actividad de usuario actualizada
- `update_user_status` - Actualizar estado de ánimo/batería social
- `user_status_updated` - Estado de usuario actualizado

### Tareas
- `task_update` - Actualización de tarea
- `task_completed` - Tarea completada

### Chat
- `chat_message` - Enviar mensaje de chat
- `new_chat_message` - Nuevo mensaje recibido

## Tópicos MQTT

La aplicación utiliza los siguientes tópicos MQTT para comunicación en tiempo real:

- `tmg/groups/[groupId]/tasks` - Actualizaciones de tareas
- `tmg/groups/[groupId]/activities` - Actividades de usuarios
- `tmg/groups/[groupId]/updates` - Actualizaciones del grupo
- `tmg/groups/[groupId]/chat` - Mensajes de chat

## Estructura del Proyecto

```
src/
├── app/                    # Páginas y API Routes (Next.js 15)
│   ├── api/               # Endpoints de API
│   │   ├── auth/          # Autenticación
│   │   ├── groups/        # Gestión de grupos
│   │   └── tasks/         # Gestión de tareas
│   ├── globals.css        # Estilos globales
│   ├── layout.tsx         # Layout principal
│   └── page.tsx           # Página principal
├── components/            # Componentes React
│   ├── auth/             # Componentes de autenticación
│   └── ui/               # Componentes UI (shadcn/ui)
├── hooks/                # Hooks personalizados
│   ├── useAuth.ts        # Gestión de autenticación
│   ├── useSocket.ts      # Conexión Socket.IO
│   └── useToast.ts       # Notificaciones toast
└── lib/                  # Utilidades y configuración
    ├── db.ts             # Conexión a base de datos (Prisma)
    ├── mqtt.ts           # Servicio MQTT
    ├── socket.ts         # Configuración Socket.IO
    └── utils.ts          # Utilidades varias
```

## Contribuir

1. Hacer fork del repositorio
2. Crear una rama para tu feature (`git checkout -b feature/nueva-funcionalidad`)
3. Commit tus cambios (`git commit -am 'Añadir nueva funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Crear un Pull Request

## Licencia

Este proyecto está bajo la Licencia MIT - ver el archivo LICENSE para detalles.

## Soporte

Para soporte o preguntas, por favor abre un issue en el repositorio.