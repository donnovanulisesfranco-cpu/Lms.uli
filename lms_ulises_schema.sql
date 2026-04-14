-- MÓDULO 1: USUARIOS Y ROLES
CREATE TABLE roles (
    id_rol SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL, -- administrador, docente, estudiante
    descripcion TEXT
);

CREATE TABLE usuarios (
    id_usuario SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(20) DEFAULT 'activo',
    id_rol INT REFERENCES roles(id_rol) ON DELETE SET NULL
);

-- MÓDULO 2: CURSOS
CREATE TABLE categorias (
    id_categoria SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT
);

CREATE TABLE cursos (
    id_curso SERIAL PRIMARY KEY,
    nombre VARCHAR(200) NOT NULL,
    descripcion TEXT,
    imagen_url TEXT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(20) DEFAULT 'activo',
    id_categoria INT REFERENCES categorias(id_categoria) ON DELETE SET NULL,
    id_docente INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE
);

CREATE TABLE inscripciones (
    id_inscripcion SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    id_curso INT REFERENCES cursos(id_curso) ON DELETE CASCADE,
    fecha_inscripcion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(20) DEFAULT 'activo',
    UNIQUE(id_usuario, id_curso)
);

-- MÓDULO 3: CONTENIDOS / UNIDADES
CREATE TABLE unidades (
    id_unidad SERIAL PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL,
    descripcion TEXT,
    orden INT NOT NULL,
    id_curso INT REFERENCES cursos(id_curso) ON DELETE CASCADE
);

CREATE TABLE materiales (
    id_material SERIAL PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL,
    tipo VARCHAR(50) NOT NULL, -- texto, video, enlace, documento
    contenido TEXT, -- texto o URL
    fecha_publicacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    id_unidad INT REFERENCES unidades(id_unidad) ON DELETE CASCADE
);

-- MÓDULO 4: TAREAS
CREATE TABLE tareas (
    id_tarea SERIAL PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL,
    instrucciones TEXT,
    fecha_limite TIMESTAMP,
    fecha_publicacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    id_unidad INT REFERENCES unidades(id_unidad) ON DELETE CASCADE
);

CREATE TABLE entregas (
    id_entrega SERIAL PRIMARY KEY,
    id_tarea INT REFERENCES tareas(id_tarea) ON DELETE CASCADE,
    id_usuario INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    contenido TEXT, -- texto, link o archivo
    fecha_entrega TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(50) DEFAULT 'entregado'
);

-- MÓDULO 5: EVALUACIONES
CREATE TABLE cuestionarios (
    id_cuestionario SERIAL PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL,
    descripcion TEXT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    id_unidad INT REFERENCES unidades(id_unidad) ON DELETE CASCADE
);

CREATE TABLE preguntas (
    id_pregunta SERIAL PRIMARY KEY,
    texto TEXT NOT NULL,
    id_cuestionario INT REFERENCES cuestionarios(id_cuestionario) ON DELETE CASCADE
);

CREATE TABLE opciones_respuesta (
    id_opcion SERIAL PRIMARY KEY,
    texto TEXT NOT NULL,
    es_correcta BOOLEAN NOT NULL DEFAULT FALSE,
    id_pregunta INT REFERENCES preguntas(id_pregunta) ON DELETE CASCADE
);

CREATE TABLE respuestas_usuario (
    id_respuesta SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    id_pregunta INT REFERENCES preguntas(id_pregunta) ON DELETE CASCADE,
    id_opcion INT REFERENCES opciones_respuesta(id_opcion) ON DELETE CASCADE
);

CREATE TABLE resultados_cuestionario (
    id_resultado SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    id_cuestionario INT REFERENCES cuestionarios(id_cuestionario) ON DELETE CASCADE,
    calificacion DECIMAL(5,2),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- MÓDULO 6: CALIFICACIONES
CREATE TABLE calificaciones (
    id_calificacion SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    id_tarea INT REFERENCES tareas(id_tarea) ON DELETE CASCADE,
    id_cuestionario INT REFERENCES cuestionarios(id_cuestionario) ON DELETE CASCADE,
    calificacion DECIMAL(5,2) NOT NULL,
    retroalimentacion TEXT,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CHECK (
        (id_tarea IS NOT NULL AND id_cuestionario IS NULL) OR 
        (id_tarea IS NULL AND id_cuestionario IS NOT NULL)
    )
);

-- MÓDULO 7: FORO
CREATE TABLE foros (
    id_foro SERIAL PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL,
    descripcion TEXT,
    id_curso INT REFERENCES cursos(id_curso) ON DELETE CASCADE
);

CREATE TABLE mensajes (
    id_mensaje SERIAL PRIMARY KEY,
    contenido TEXT NOT NULL,
    fecha_publicacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    id_usuario INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    id_foro INT REFERENCES foros(id_foro) ON DELETE CASCADE,
    id_mensaje_padre INT REFERENCES mensajes(id_mensaje) ON DELETE CASCADE
);

-- MÓDULO 8: DASHBOARD / PROGRESO
CREATE TABLE progreso_curso (
    id_progreso SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    id_curso INT REFERENCES cursos(id_curso) ON DELETE CASCADE,
    porcentaje_avance DECIMAL(5,2) DEFAULT 0.00,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(id_usuario, id_curso)
);

-- CARACTERÍSTICAS AVANZADAS
CREATE TABLE notificaciones (
    id_notificacion SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    mensaje TEXT NOT NULL,
    leido BOOLEAN DEFAULT FALSE,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE historial_actividad (
    id_actividad SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    accion VARCHAR(255) NOT NULL,
    descripcion TEXT,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
