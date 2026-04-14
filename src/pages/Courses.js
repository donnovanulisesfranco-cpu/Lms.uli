import React, { useEffect, useState } from 'react';
import { Search, Filter, BookOpen, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const Courses = ({ session }) => {
  const userRole = session?.user?.user_metadata?.role || 'estudiante';
  const currentUserId = session?.user?.id_usuario;

  const [courses, setCourses] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseDesc, setNewCourseDesc] = useState('');
  
  const [showEnrollModal, setShowEnrollModal] = useState(null); // holds course ID
  const [enrollEmail, setEnrollEmail] = useState('');

  // Fetch from Supabase
  const fetchCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('cursos')
        .select(`
          id_curso, nombre, descripcion, estado,
          inscripciones ( id_usuario )
        `);
      if (error) throw error;
      setCourses(data || []);
    } catch (e) {
      console.error("Error cargando cursos desde Supabase:", e);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const filtered = courses.filter(c => c.nombre.toLowerCase().includes(searchTerm.toLowerCase()));

  // Self Enrollment
  const handleEnrollSelf = async (id_curso) => {
    if (!currentUserId) return alert("Error: No tienes una identidad de red válida. Vuelve a iniciar sesión.");
    try {
      const { error } = await supabase.from('inscripciones').insert([{ id_curso, id_usuario: currentUserId }]);
      if (error && error.code !== '23505') throw error; // ignore unique constraint duplicate mostly
      alert("¡Inscripción exitosa en Supabase! Ya puedes ingresar al curso.");
      fetchCourses();
    } catch(err) {
      alert("Fallo al inscribir: " + err.message);
    }
  };

  // Admin manual Enrollment
  const handleManualEnroll = async (e) => {
    e.preventDefault();
    if (!enrollEmail.trim()) return;
    const targetIdCurso = showEnrollModal;

    try {
      // Find the user by exact email
      const { data: userRaw, error: userErr } = await supabase.from('usuarios').select('id_usuario').eq('email', enrollEmail).single();
      if (!userRaw || userErr) {
         return alert("Ese correo no existe en la base de datos de usuarios registrados.");
      }

      const { error } = await supabase.from('inscripciones').insert([{ id_curso: targetIdCurso, id_usuario: userRaw.id_usuario }]);
      if (error && error.code !== '23505') throw error;
      
      alert(`¡${enrollEmail} inscrito correctamente desde red!`);
      setEnrollEmail('');
      setShowEnrollModal(null);
      fetchCourses();
    } catch(err) {
      alert("Error al intentar matricular: " + err.message);
    }
  };

  // Add course
  const handleAddCourse = async (e) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('cursos').insert([{ 
        nombre: newCourseName, 
        descripcion: newCourseDesc || "Curso General", 
        id_docente: userRole === 'docente' ? currentUserId : null,
        id_categoria: 1 // Defaulting all generically to '1' for bypass safety
      }]);
      if (error) throw error;
      setShowModal(false);
      setNewCourseName('');
      setNewCourseDesc('');
      fetchCourses();
    } catch(err) {
      alert("No se pudo crear el curso: " + err.message);
    }
  };

  return (
    <div className="layout-container">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-xl font-bold">Catálogo Universitario</h1>
        {(userRole === 'administrador' || userRole === 'docente') && (
           <button onClick={() => setShowModal(true)} className="btn btn-primary">Nuevo Curso</button>
        )}
      </div>
      
      <div className="flex gap-4 mb-6">
        <div className="relative" style={{ flexGrow: 1 }}>
          <Search className="absolute text-muted" size={18} style={{ top: '10px', left: '10px', position: 'absolute' }} />
          <input 
            type="text" 
            placeholder="Buscar por título..." 
            className="input" 
            style={{ paddingLeft: '2.5rem' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button className="btn btn-secondary">
          <Filter size={18} />
          Filtrar
        </button>
      </div>

      <div className="grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
        {filtered.map(course => {
          // Relational structure from Supabase
          const inscritosRows = course.inscripciones || [];
          const isEnrolled = inscritosRows.some(insc => insc.id_usuario === currentUserId);
          const isStaff = userRole === 'administrador' || userRole === 'docente';

          return (
            <div key={course.id_curso} className="card p-4" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column' }}>
              <div style={{ width: '100%', height: '140px', backgroundColor: 'var(--surface-hover)', borderRadius: 'var(--radius-sm)', marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BookOpen size={40} className="text-muted" />
              </div>
              <h3 className="font-semibold text-lg">{course.nombre}</h3>
              <p className="text-sm text-muted mt-2" style={{ flexGrow: 1 }}>{course.descripcion}</p>
              
              {isStaff && (
                 <p className="text-xs text-primary mt-2 font-bold">Inscritos Oficiales (Red): {inscritosRows.length}</p>
              )}

              <div className="flex justify-between items-center mt-4 pt-4" style={{ borderTop: '1px solid var(--border-color)' }}>
                <span className="text-xs font-bold text-primary px-2 py-1" style={{ backgroundColor: 'var(--accent-light)', borderRadius: '1rem' }}>
                  {course.estado}
                </span>
                <div className="flex gap-2">
                  {isStaff && (
                     <button onClick={() => setShowEnrollModal(course.id_curso)} className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }} title="Inscribir Alumno Manualmente">
                       <Users size={16} />
                     </button>
                  )}
                  {(isEnrolled || isStaff) ? (
                    <Link to={`/courses/${course.id_curso}`} className="btn btn-primary" style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}>Ingresar</Link>
                  ) : (
                    <button onClick={() => handleEnrollSelf(course.id_curso)} className="btn btn-primary" style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}>Inscribirme</button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div className="card p-6" style={{ width: '400px' }}>
            <h3 className="font-bold text-lg mb-4">Crear Nuevo Curso Relacional</h3>
            <form onSubmit={handleAddCourse} className="flex-col gap-4" style={{ display: 'flex' }}>
              <input required value={newCourseName} onChange={e => setNewCourseName(e.target.value)} type="text" placeholder="Nombre completo del curso" className="input" />
              <input value={newCourseDesc} onChange={e => setNewCourseDesc(e.target.value)} type="text" placeholder="Descripción breve" className="input" />
              <div className="flex gap-2 justify-end mt-4">
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">Cancelar</button>
                <button type="submit" className="btn btn-primary">Crear Vía SQL</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEnrollModal !== null && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div className="card p-6" style={{ width: '400px' }}>
            <h3 className="font-bold text-lg mb-4">Inscribir Alumno al Curso</h3>
            <p className="text-sm text-muted mb-4">Ingresa el correo exacto del estudiante registrado en la BD. (Ej. bypass@lms.local)</p>
            <form onSubmit={handleManualEnroll} className="flex-col gap-4" style={{ display: 'flex' }}>
              <input required value={enrollEmail} onChange={e => setEnrollEmail(e.target.value)} type="text" placeholder="Correo del estudiante" className="input" />
              <div className="flex gap-2 justify-end mt-4">
                <button type="button" onClick={() => setShowEnrollModal(null)} className="btn btn-secondary">Cancelar</button>
                <button type="submit" className="btn btn-primary">Añadir Estudiante</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Courses;
