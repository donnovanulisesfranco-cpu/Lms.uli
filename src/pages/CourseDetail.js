import React, { useState, useEffect } from 'react';
import { FileText, Video, HelpCircle, Upload, MessageSquare, Check, X, Clock, Star } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const CourseDetail = ({ session }) => {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState('contenido'); // contenido, tareas, foro, asistencia, boleta
  const userRole = session?.user?.user_metadata?.role || 'estudiante';
  const userName = (session?.user?.email || 'estudiante').split('@')[0];

  const [infoCurso, setInfoCurso] = useState(null);
  const [matriculados, setMatriculados] = useState([]);
  const [alumnosDbIdMap, setAlumnosDbIdMap] = useState({});
  const [tareas, setTareas] = useState([]);
  const [dbUnidadId, setDbUnidadId] = useState(null);
  const [dbForoId, setDbForoId] = useState(null);
  const [forumPosts, setForumPosts] = useState([]);
  const [overrideGrades, setOverrideGrades] = useState({});
  const [dynamicUserId, setDynamicUserId] = useState(session?.user?.id_usuario ? Number(session.user.id_usuario) : (Number(localStorage.getItem('mockUserId')) || 0));

  const fetchCourseData = async () => {
     try {
         let resolvedUserId = dynamicUserId;
         if (!resolvedUserId && session?.user?.email) {
            const { data: u } = await supabase.from('usuarios').select('id_usuario').eq('email', session.user.email).maybeSingle();
            if (u) {
               resolvedUserId = u.id_usuario;
               setDynamicUserId(u.id_usuario);
               localStorage.setItem('mockUserId', u.id_usuario);
            }
         }
         // Load course and enrolled students
         const { data: courseRow } = await supabase.from('cursos')
            .select(`*, inscripciones(id_usuario, calificacion_final, usuarios(nombre))`)
            .eq('id_curso', id).maybeSingle();
         if (courseRow) {
            setInfoCurso(courseRow);
            const matricArr = [];
            const idMap = {};
            const ob = {};
            courseRow.inscripciones?.forEach(insc => {
                const n = insc.usuarios?.nombre;
                if (n) {
                   matricArr.push(n);
                   idMap[n] = insc.id_usuario;
                   if (insc.calificacion_final !== null && insc.calificacion_final !== undefined) {
                       ob[n] = insc.calificacion_final;
                   }
                }
            });
            setMatriculados(matricArr);
            setAlumnosDbIdMap(idMap);
            setOverrideGrades(ob);
         }

         // Load Units and Tasks
         let { data: uds } = await supabase.from('unidades')
            .select(`
              id_unidad,
              tareas (
                 id_tarea, titulo, fecha_limite,
                 entregas (id_usuario, contenido, usuarios(nombre)),
                 calificaciones (id_usuario, calificacion)
              )
            `)
            .eq('id_curso', id);
            
         if (!uds || uds.length === 0) {
            // Create a dummy master unit if none exists
            const { data: newUd } = await supabase.from('unidades').insert([
               { titulo: 'Unidad Principal', orden: 1, id_curso: id }
            ]).select().single();
            uds = [newUd];
         }
         
         setDbUnidadId(uds[0]?.id_unidad);

         const mappedTareas = [];
         uds.forEach(u => {
            if (u.tareas) {
               u.tareas.forEach(t => {
                   const mappedEntregas = [];
                   if (t.entregas) {
                       t.entregas.forEach(ent => {
                           const calRow = t.calificaciones?.find(c => c.id_usuario === ent.id_usuario);
                           mappedEntregas.push({
                               id_usuario: ent.id_usuario,
                               alumno: ent.usuarios?.nombre || `Usuario ${ent.id_usuario}`,
                               archivo: ent.contenido,
                               calificacion: calRow ? calRow.calificacion : null
                           });
                       });
                   }
                   mappedTareas.push({
                       id: t.id_tarea,
                       titulo: t.titulo,
                       fecha: t.fecha_limite ? `Vence: ${new Date(t.fecha_limite).toLocaleDateString()}` : 'Sin fecha límite',
                       rawDate: t.fecha_limite ? t.fecha_limite.split('T')[0] : '',
                       entregas: mappedEntregas
                   });
               });
            }
         });
         
         setTareas(mappedTareas);

         // Load Forum and Messages
         let { data: forosDataList, error: foroErr } = await supabase.from('foros')
            .select(`*, mensajes(*, usuarios(nombre, roles(nombre)))`)
            .eq('id_curso', id)
            .order('id_foro', { ascending: true })
            .limit(1);
            
         let foroData = forosDataList && forosDataList.length > 0 ? forosDataList[0] : null;
            
         if (!foroData) {
            const { data: newF } = await supabase.from('foros').insert([{ id_curso: id, titulo: 'Foro Colaborativo' }]).select().single();
            foroData = { ...newF, mensajes: [] };
         }
         setDbForoId(foroData.id_foro);
         
         const mPosts = (foroData.mensajes || []).map(m => ({
            id: m.id_mensaje,
            autor: m.usuarios?.nombre || "Anónimo",
            role: m.usuarios?.roles?.nombre || "Estudiante",
            msg: m.contenido,
            date: new Date(m.fecha_publicacion).toLocaleDateString()
         }));
         setForumPosts(mPosts);
         
         // Load Asistencia
         const { data: listAsist } = await supabase.from('asistencias')
            .select(`fecha, estado, id_usuario, usuarios(nombre)`)
            .eq('id_curso', id);
            
         const parsedAsist = {};
         (listAsist || []).forEach(row => {
            if (!parsedAsist[row.fecha]) parsedAsist[row.fecha] = {};
            if (row.usuarios?.nombre) {
               parsedAsist[row.fecha][row.usuarios.nombre] = row.estado;
            }
         });
         
         const loadedArray = Object.keys(parsedAsist).map(d => ({ date: d, records: parsedAsist[d] }));
         setAsistencias(loadedArray);
         
     } catch(err) {
         console.error('Error fetching course deep info:', err);
     }
  };

  useEffect(() => {
     if (id) fetchCourseData();
     // eslint-disable-next-line
  }, [id]);

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showEditTaskModal, setShowEditTaskModal] = useState(false);
  const [showGradeModal, setShowGradeModal] = useState(false);
  const [showStudentUploadModal, setShowStudentUploadModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDate, setNewTaskDate] = useState('');
  
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskDate, setEditTaskDate] = useState('');
  
  const [gradesInput, setGradesInput] = useState({});

  const unidades = [
    { id: 1, titulo: "Unidad 1: Conceptos Básicos", materiales: [
      { id: 101, tipo: "video", titulo: "Introducción a la plataforma" },
      { id: 102, tipo: "texto", titulo: "Lectura obligatoria: Historia del web" }
    ]}
  ];

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!dbUnidadId) return alert("Error detectando la Unidad para asociar la tarea");
    try {
       await supabase.from('tareas').insert([{
           titulo: newTaskTitle,
           fecha_limite: newTaskDate || null,
           id_unidad: dbUnidadId
       }]);
       setNewTaskTitle('');
       setNewTaskDate('');
       setShowTaskModal(false);
       fetchCourseData(); // reload UI
    } catch(err) { alert(err.message); }
  };

  const handleDeleteTask = async (taskId) => {
    if (window.confirm("¿Seguro que deseas eliminar esta actividad?")) {
       try {
           await supabase.from('tareas').delete().eq('id_tarea', taskId);
           fetchCourseData();
       } catch(err) { alert(err.message); }
    }
  };

  const openEditTaskModal = (t) => {
    setEditingTaskId(t.id);
    setEditTaskTitle(t.titulo);
    setEditTaskDate(t.rawDate || '');
    setShowEditTaskModal(true);
  };

  const handleEditTaskSubmit = async (e) => {
    e.preventDefault();
    try {
        await supabase.from('tareas').update({
           titulo: editTaskTitle,
           fecha_limite: editTaskDate || null
        }).eq('id_tarea', editingTaskId);
        setShowEditTaskModal(false);
        fetchCourseData();
    } catch(err) { alert(err.message); }
  };

  const handleDownload = (e, filename) => {
    e.preventDefault();
    const element = document.createElement("a");
    const file = new Blob([`Contenido simulado (dummy data) para el archivo entregado: ${filename}`], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = filename;
    document.body.appendChild(element); // Required for FireFox
    element.click();
    document.body.removeChild(element);
  };

  const handleGradeSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTask) return;
    try {
       // Insert or update grades. We must loop over submissions.
       // Because Supabase handles constraints, or we can just delete previous for task/user and insert
       const gradesToUpsert = [];
       selectedTask.entregas.forEach(ent => {
          if (gradesInput[ent.alumno] !== undefined && gradesInput[ent.alumno] !== '') {
             gradesToUpsert.push({
                calificacion: gradesInput[ent.alumno],
                id_usuario: ent.id_usuario,
                id_tarea: selectedTask.id
             });
          }
       });

       for (const gradeObj of gradesToUpsert) {
           // Delete existing grade for user/task pair (mimicking composite key unique logic)
           await supabase.from('calificaciones').delete().eq('id_tarea', gradeObj.id_tarea).eq('id_usuario', gradeObj.id_usuario);
           await supabase.from('calificaciones').insert([gradeObj]);
       }

       setShowGradeModal(false);
       fetchCourseData();
    } catch(err) { alert(err.message); }
  };

  const handleStudentUpload = async (e) => {
    e.preventDefault();
    if (!dynamicUserId) return alert("Se requiere ID válido para entregar.");
    try {
       await supabase.from('entregas').insert([{
           id_usuario: dynamicUserId,
           id_tarea: selectedTask.id,
           contenido: "mi_tarea.zip" // Simulación de archivo subido
       }]);
       setShowStudentUploadModal(false);
       fetchCourseData();
    } catch(err) { alert(err.message); }
  };

  // ----------------------------------------
  // FORUM LOGIC
  // ----------------------------------------
  const [newForumMsg, setNewForumMsg] = useState('');

  const handleForumSubmit = async (e) => {
    e.preventDefault();
    if (!newForumMsg.trim()) return;
    if (!dynamicUserId) return alert("Error: No se pudo identificar tu usuario para publicar el mensaje.");
    if (!dbForoId) return alert("Error: El foro no está inicializado en la base de datos.");
    try {
        await supabase.from('mensajes').insert([{
           contenido: newForumMsg,
           id_usuario: dynamicUserId,
           id_foro: dbForoId
        }]);
        setNewForumMsg('');
        fetchCourseData();
    } catch(err) { alert(err.message); }
  };

  // ----------------------------------------
  // ATTENDANCE (ASISTENCIA) LOGIC
  // ----------------------------------------
  const [asistencias, setAsistencias] = useState([]);
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [currentAttendance, setCurrentAttendance] = useState({});

  // Load existing records when date changes
  useEffect(() => {
    const recordToday = asistencias.find(a => a.date === attendanceDate);
    if (recordToday) {
      setCurrentAttendance(recordToday.records);
    } else {
      setCurrentAttendance({});
    }
  }, [attendanceDate, asistencias]);

  const handleSaveAttendance = async (e) => {
    e.preventDefault();
    try {
        const recordsToUpsert = [];
        Object.keys(currentAttendance).forEach(alumno => {
           const dbUserId = alumnosDbIdMap[alumno];
           if (dbUserId !== undefined) {
               recordsToUpsert.push({
                  id_curso: id,
                  id_usuario: dbUserId,
                  fecha: attendanceDate,
                  estado: currentAttendance[alumno]
               });
           }
        });
        
        for (const rec of recordsToUpsert) {
            await supabase.from('asistencias').delete().eq('id_curso', id).eq('id_usuario', rec.id_usuario).eq('fecha', rec.fecha);
            await supabase.from('asistencias').insert([rec]);
        }
        
        alert("¡Asistencia almacenada con éxito en la base de datos SQL!");
        fetchCourseData();
    } catch(err) {
        alert(err.message);
    }
  };

  const handleMark = (alumno, status) => {
    // status: 'presente', 'retardo', 'ausente'
    setCurrentAttendance({ ...currentAttendance, [alumno]: status });
  };

  // ----------------------------------------
  // EVALUATION & RATING LOGIC
  // ----------------------------------------
  const [teacherRating, setTeacherRating] = useState(() => {
    const saved = localStorage.getItem(`lms_mock_ratings_${id}_${userName}`);
    if (saved) return JSON.parse(saved);
    return 0; // 0 significa no calificado aún
  });
  const [hoverRating, setHoverRating] = useState(0);

  // ----------------------------------------
  // GRADEBOOK (BOLETA GENERAL) LOGIC
  // ----------------------------------------
  
  const handleSaveBoleta = async () => {
    try {
        const promises = Object.keys(overrideGrades).map(async (alumno) => {
           const dbUserId = alumnosDbIdMap[alumno];
           const calif = overrideGrades[alumno];
           if (dbUserId !== undefined) {
               return supabase.from('inscripciones')
                 .update({ calificacion_final: calif === '' ? null : parseFloat(calif) })
                 .eq('id_curso', id)
                 .eq('id_usuario', dbUserId);
           }
        });
        await Promise.all(promises);
        alert("¡Boleta Guardada Oficialmente en Base de Datos SQL!");
        fetchCourseData();
    } catch(err) {
        alert("Error guardando boletas: " + err.message);
    }
  };

  const getAvgTareas = (alumno) => {
    let sum = 0;
    let count = 0;
    tareas.forEach(t => {
      const ent = t.entregas.find(e => 
          e.alumno === alumno || 
          (alumno === userName && Number(e.id_usuario) === dynamicUserId) ||
          e.alumno.toLowerCase().includes(alumno.toLowerCase())
      );
      if (ent && ent.calificacion !== null && ent.calificacion !== '') {
         sum += parseInt(ent.calificacion);
         count++;
      }
    });
    return count > 0 ? Math.round(sum / count) : 0;
  };

  return (
    <div className="layout-container">
      <h1 className="text-xl font-bold mb-2">{infoCurso ? infoCurso.nombre : "Cargando Curso..."}</h1>
      
      <div className="flex items-center gap-4 mb-6">
         <p className="text-muted">Instructor: Principal</p>
         {userRole === 'estudiante' ? (
           <div className="flex items-center" style={{ backgroundColor: 'var(--surface-hover)', padding: '0.2rem 0.5rem', borderRadius: '1rem' }}>
              <span className="text-xs text-muted mr-2">Evalúa su clase:</span>
              <div className="flex" onMouseLeave={() => setHoverRating(0)}>
                 {[1,2,3,4,5].map(star => (
                    <Star 
                      key={star} 
                      size={16} 
                      cursor="pointer"
                      fill={(hoverRating || teacherRating) >= star ? '#fbbf24' : 'transparent'}
                      color={(hoverRating || teacherRating) >= star ? '#fbbf24' : '#9ca3af'}
                      onMouseEnter={() => setHoverRating(star)}
                      onClick={() => { 
                          setTeacherRating(star); 
                          alert(`¡Gracias por valorar con ${star} estrellas al docente! Tu opinión es anónima.`); 
                      }}
                    />
                 ))}
              </div>
           </div>
         ) : (
           <div className="flex items-center" style={{ backgroundColor: 'var(--surface-hover)', padding: '0.2rem 0.5rem', borderRadius: '1rem' }}>
               <span className="text-xs text-muted mr-2">Mi Calificación Global:</span>
               <div className="flex">
                  <Star size={16} fill="#fbbf24" color="#fbbf24" />
                  <Star size={16} fill="#fbbf24" color="#fbbf24" />
                  <Star size={16} fill="#fbbf24" color="#fbbf24" />
                  <Star size={16} fill="#fbbf24" color="#fbbf24" />
                  <Star size={16} fill="transparent" color="#9ca3af" />
               </div>
               <span className="text-xs text-primary font-bold ml-2">4.2 / 5.0</span>
           </div>
         )}
      </div>

      {/* Tabs */}
      <div className="flex gap-4 mb-6" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', overflowX: 'auto' }}>
        <button onClick={() => setActiveTab('contenido')} className={`font-semibold ${activeTab === 'contenido' ? 'text-primary' : 'text-muted'}`}>Contenido</button>
        <button onClick={() => setActiveTab('tareas')} className={`font-semibold ${activeTab === 'tareas' ? 'text-primary' : 'text-muted'}`}>Tareas / Cuestionarios</button>
        <button onClick={() => setActiveTab('boleta')} className={`font-semibold ${activeTab === 'boleta' ? 'text-primary' : 'text-muted'}`}>Calificaciones</button>
        <button onClick={() => setActiveTab('foro')} className={`font-semibold ${activeTab === 'foro' ? 'text-primary' : 'text-muted'}`}>Foro Colaborativo</button>
        <button onClick={() => setActiveTab('asistencia')} className={`font-semibold ${activeTab === 'asistencia' ? 'text-primary' : 'text-muted'}`}>Asistencia</button>
      </div>

      {activeTab === 'contenido' && (
        <div className="flex-col gap-6" style={{ display: 'flex' }}>
          {unidades.map(unidad => (
            <div key={unidad.id} className="card p-4">
              <h3 className="font-bold text-lg mb-4" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>{unidad.titulo}</h3>
              <ul className="flex-col gap-2" style={{ display: 'flex' }}>
                {unidad.materiales.map(mat => (
                  <li key={mat.id} className="flex items-center gap-2 p-2 hover:bg-surface-hover rounded cursor-pointer" style={{ transition: 'background 0.2s' }}>
                    {mat.tipo === 'video' ? <Video size={18} className="text-accent-primary" /> : <FileText size={18} className="text-secondary" />}
                    <span>{mat.titulo}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'tareas' && (
        <div className="flex-col gap-4" style={{ display: 'flex' }}>
          {(userRole === 'docente' || userRole === 'administrador') && (
            <button onClick={() => setShowTaskModal(true)} className="btn btn-primary" style={{ alignSelf: 'flex-start', marginBottom: '1rem' }}>
              + Publicar Nueva Actividad
            </button>
          )}

          {tareas.map(t => {
            const miEntrega = t.entregas.find(ent => Number(ent.id_usuario) === dynamicUserId || ent.alumno.toLowerCase().includes(userName.toLowerCase()));
            return (
              <div key={t.id} className="card p-4 flex justify-between items-center">
                <div>
                  <h4 className="font-semibold text-lg flex items-center gap-2">
                    {t.titulo.includes('Cuestionario') ? <HelpCircle className="text-warning" /> : <Upload className="text-primary" />}
                    {t.titulo}
                  </h4>
                  <p className="text-sm text-danger mt-1">{t.fecha}</p>
                  
                  {userRole === 'estudiante' && miEntrega && (
                    <div className="mt-2 text-sm">
                      <span className="font-bold p-1 rounded" style={{ backgroundColor: 'var(--success)', color: 'white' }}>Entregado</span>
                      {miEntrega.calificacion !== null ? 
                        <span className="ml-2 font-bold text-success">Calificación: {miEntrega.calificacion}/100</span> : 
                        <span className="ml-2 text-muted">Pendiente de calificación</span>
                      }
                    </div>
                  )}

                  {(userRole === 'docente' || userRole === 'administrador') && (
                     <p className="text-sm text-muted mt-1">Entregas recibidas: {t.entregas.length}</p>
                  )}
                </div>
                
                <div className="flex gap-2">
                  {(userRole === 'docente' || userRole === 'administrador') && (
                    <>
                      <button onClick={() => openEditTaskModal(t)} className="btn btn-secondary">Editar</button>
                      <button onClick={() => handleDeleteTask(t.id)} className="btn" style={{ backgroundColor: 'var(--danger)', color: 'white', border: 'none' }}>Eliminar</button>
                    </>
                  )}
                  <button 
                    onClick={() => {
                      setSelectedTask(t);
                      if (userRole === 'docente' || userRole === 'administrador') {
                        const grades = {};
                        t.entregas.forEach(ent => grades[ent.alumno] = ent.calificacion || '');
                        setGradesInput(grades);
                        setShowGradeModal(true);
                      } else {
                        if (!miEntrega) setShowStudentUploadModal(true);
                      }
                    }}
                    className={`btn ${miEntrega && userRole === 'estudiante' ? 'btn-secondary' : 'btn-primary'}`}
                    disabled={Boolean(miEntrega && userRole === 'estudiante')} 
                  >
                    {(userRole === 'docente' || userRole === 'administrador') ? 'Calificar / Entregas' : (miEntrega ? 'Enviado' : (t.titulo.includes('Cuestionario') ? 'Responder' : 'Entregar'))}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'foro' && (
        <div className="card p-6">
           <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><MessageSquare className="text-primary"/> Foro de Discusión</h3>
           <div className="flex-col gap-4 mb-6" style={{ display: 'flex', maxHeight: '300px', overflowY: 'auto' }}>
              {forumPosts.map(post => (
                 <div key={post.id} className="p-4" style={{ backgroundColor: 'var(--surface-hover)', borderRadius: 'var(--radius-sm)' }}>
                    <div className="flex justify-between items-center mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-primary">{post.autor}</span>
                        <span className="text-xs text-muted" style={{ backgroundColor: 'var(--border-color)', padding: '0.1rem 0.4rem', borderRadius: '1rem', textTransform: 'capitalize' }}>
                           {post.role}
                        </span>
                      </div>
                      <span className="text-xs text-muted">{post.date}</span>
                    </div>
                    <p style={{ fontSize: '0.95rem' }}>{post.msg}</p>
                 </div>
              ))}
              {forumPosts.length === 0 && <p className="text-muted text-center py-4">Nadie ha publicado nada todavía. ¡Sé el primero!</p>}
           </div>
           
           <form onSubmit={handleForumSubmit} className="flex gap-2">
             <input required type="text" value={newForumMsg} onChange={e=>setNewForumMsg(e.target.value)} placeholder="Escribe algo al grupo..." className="input flex-grow" />
             <button type="submit" className="btn btn-primary">Publicar Mensaje</button>
           </form>
        </div>
      )}

      {activeTab === 'boleta' && (
        <div className="card p-6">
           {userRole === 'estudiante' ? (
             <div>
                <h3 className="font-bold text-lg mb-4 text-center">Mi Boleta de Calificaciones</h3>
                <p className="text-muted text-sm text-center mb-6">Aquí puedes ver el promedio general de tus evaluaciones hasta el momento.</p>
                <div className="flex justify-center mb-6">
                   <div style={{ backgroundColor: 'var(--surface-hover)', padding: '2rem', borderRadius: '1rem', textAlign: 'center', minWidth: '200px' }}>
                      <p className="text-sm text-muted font-bold mb-2">Tu Promedio Final</p>
                      <span style={{ fontSize: '4rem', fontWeight: '900', color: overrideGrades[userName] ? 'var(--primary)' : 'var(--text)' }}>
                         {overrideGrades[userName] !== undefined && overrideGrades[userName] !== '' ? overrideGrades[userName] : getAvgTareas(userName)}
                      </span>
                      <p className="text-xs text-muted mt-2">Promedio sobre 100 ptos.</p>
                   </div>
                </div>
                
                <h4 className="font-bold mb-2">Desglose de Actividades Evaluadas:</h4>
                <ul className="flex-col gap-2" style={{ display: 'flex' }}>
                   {tareas.map(t => {
                      const ent = t.entregas.find(e => Number(e.id_usuario) === dynamicUserId || e.alumno.toLowerCase().includes(userName.toLowerCase()));
                      if (!ent || ent.calificacion === null || ent.calificacion === '') return null;
                      return (
                         <li key={t.id} className="flex justify-between p-3 rounded" style={{ backgroundColor: 'var(--surface-hover)' }}>
                            <span>{t.titulo}</span>
                            <span className="font-bold text-primary">{ent.calificacion}/100</span>
                         </li>
                      );
                   })}
                </ul>
             </div>
           ) : (
             <div>
                <div className="flex justify-between items-center mb-4 pb-4" style={{ borderBottom: '1px solid var(--border-color)' }}>
                   <h3 className="font-bold text-lg">Reporte de Calificaciones Generales del Grupo</h3>
                </div>
                <div style={{ overflowX: 'auto' }}>
                   <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', minWidth: '600px' }}>
                     <thead>
                       <tr style={{ borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--surface-hover)' }}>
                         <th style={{ padding: '0.75rem' }}>Estudiante</th>
                         <th style={{ padding: '0.75rem', textAlign: 'center' }}>Media de Tareas</th>
                         <th style={{ padding: '0.75rem', textAlign: 'center' }}>Calificación Impuesta (Final)</th>
                       </tr>
                     </thead>
                     <tbody>
                       {matriculados.map((alumno, idx) => {
                          const computedAvg = getAvgTareas(alumno);
                          return (
                            <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                              <td style={{ padding: '0.75rem', fontWeight: 'bold' }}>{alumno}</td>
                              <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                                 <span className="font-bold p-1 rounded" style={{ backgroundColor: 'var(--accent-light)', color: 'var(--primary)' }}>{computedAvg}</span>
                              </td>
                              <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                                 <input 
                                   type="number" min="0" max="100" 
                                   className="input" style={{ width: '90px', padding: '0.25rem', textAlign: 'center' }} 
                                   placeholder={`Ej: ${computedAvg}`}
                                   value={overrideGrades[alumno] !== undefined ? overrideGrades[alumno] : ''}
                                   onChange={(e) => setOverrideGrades({...overrideGrades, [alumno]: e.target.value})}
                                   title="Establecer una calificación final arbitraria para anular el promedio calculado"
                                 />
                              </td>
                            </tr>
                          )
                       })}
                     </tbody>
                   </table>
                   {matriculados.length === 0 && <p className="text-danger mt-4 text-sm text-center">No hay alumnos inscritos en este curso aún.</p>}
                   <div className="flex justify-end mt-4">
                     <button onClick={handleSaveBoleta} className="btn btn-primary" title="Inyectar las notas fijas en Supabase DB">Guardar Notas Finales</button>
                   </div>
                </div>
             </div>
           )}
        </div>
      )}

      {activeTab === 'asistencia' && (
        <div className="card p-6">
           {userRole === 'estudiante' ? (
             <div>
                <h3 className="font-bold text-lg mb-4 text-center">Mi Historial de Asistencia</h3>
                <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', marginTop: '1rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '0.75rem' }}>Fecha</th>
                      <th style={{ padding: '0.75rem' }}>Estatus</th>
                    </tr>
                  </thead>
                  <tbody>
                    {asistencias.map((a, idx) => {
                      const matchedKey = Object.keys(a.records).find(k => k.toLowerCase().includes(userName.toLowerCase()));
                      const miEstado = a.records[`id_${dynamicUserId}`] || a.records[userName] || (matchedKey ? a.records[matchedKey] : null);
                      if(!miEstado) return null;
                      return (
                         <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                           <td style={{ padding: '0.75rem', fontWeight: 'bold' }}>{a.date}</td>
                           <td style={{ padding: '0.75rem', color: miEstado === 'presente' ? 'var(--success)' : (miEstado === 'ausente' ? 'var(--danger)' : 'var(--warning)'), fontWeight: 'bold', textTransform: 'capitalize' }}>
                              {miEstado}
                           </td>
                         </tr>
                      )
                    })}
                  </tbody>
                </table>
                {asistencias.length === 0 && <p className="text-muted text-center mt-4">No hay asistencias registradas aún.</p>}
             </div>
           ) : (
             <div>
                <div className="flex justify-between items-center mb-4 pb-4" style={{ borderBottom: '1px solid var(--border-color)' }}>
                   <h3 className="font-bold text-lg">Pase de Lista</h3>
                   <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                     <label className="text-sm font-bold text-muted">Fecha:</label>
                     <input type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} className="input bg-white" style={{ padding: '0.25rem' }} />
                   </div>
                </div>
                
                <form onSubmit={handleSaveAttendance}>
                   <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
                      {matriculados.map((alumno, i) => (
                         <div key={i} className="flex justify-between items-center p-3" style={{ backgroundColor: 'var(--surface-hover)', borderRadius: 'var(--radius-sm)' }}>
                            <span className="font-bold">{alumno}</span>
                            <div className="flex gap-2">
                               <button type="button" onClick={() => handleMark(alumno, 'presente')} className="btn" style={{ padding: '0.25rem', backgroundColor: currentAttendance[alumno] === 'presente' ? 'var(--success)' : '#e5e7eb', color: currentAttendance[alumno] === 'presente' ? 'white' : 'inherit' }} title="Presente"><Check size={20}/></button>
                               <button type="button" onClick={() => handleMark(alumno, 'retardo')} className="btn" style={{ padding: '0.25rem', backgroundColor: currentAttendance[alumno] === 'retardo' ? 'var(--warning)' : '#e5e7eb', color: currentAttendance[alumno] === 'retardo' ? 'white' : 'inherit' }} title="Retardo"><Clock size={20}/></button>
                               <button type="button" onClick={() => handleMark(alumno, 'ausente')} className="btn" style={{ padding: '0.25rem', backgroundColor: currentAttendance[alumno] === 'ausente' ? 'var(--danger)' : '#e5e7eb', color: currentAttendance[alumno] === 'ausente' ? 'white' : 'inherit' }} title="Ausente"><X size={20}/></button>
                            </div>
                         </div>
                      ))}
                   </div>
                   {matriculados.length === 0 && <p className="text-danger mt-2 text-sm text-center">No hay alumnos inscritos en este curso para pasar lista.</p>}
                   <div className="flex justify-end mt-6">
                      <button type="submit" className="btn btn-primary">Registrar Asistencia</button>
                   </div>
                </form>
             </div>
           )}
        </div>
      )}

      {/* Modals for Tasks (Keep them as they were) */}
      {showTaskModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div className="card p-6" style={{ width: '400px' }}>
            <h3 className="font-bold text-lg mb-4">Subir Nueva Actividad</h3>
            <form onSubmit={handleAddTask} className="flex-col gap-4" style={{ display: 'flex' }}>
              <input required value={newTaskTitle} onChange={e => setNewTaskTitle(e.target.value)} type="text" placeholder="Título de la Actividad" className="input" />
              <div>
                <label className="text-sm text-muted block mb-1">Fecha de Entrega (Límite):</label>
                <input value={newTaskDate} onChange={e => setNewTaskDate(e.target.value)} type="date" className="input bg-white" />
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <button type="button" onClick={() => setShowTaskModal(false)} className="btn btn-secondary">Cancelar</button>
                <button type="submit" className="btn btn-primary">Publicar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditTaskModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div className="card p-6" style={{ width: '400px' }}>
            <h3 className="font-bold text-lg mb-4">Editar Actividad</h3>
            <form onSubmit={handleEditTaskSubmit} className="flex-col gap-4" style={{ display: 'flex' }}>
              <input required value={editTaskTitle} onChange={e => setEditTaskTitle(e.target.value)} type="text" placeholder="Título de la Actividad" className="input" />
              <div>
                <label className="text-sm text-muted block mb-1">Fecha de Entrega (Límite):</label>
                <input value={editTaskDate} onChange={e => setEditTaskDate(e.target.value)} type="date" className="input bg-white" />
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <button type="button" onClick={() => setShowEditTaskModal(false)} className="btn btn-secondary">Cancelar</button>
                <button type="submit" className="btn btn-primary">Guardar Cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showStudentUploadModal && selectedTask && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
           <div className="card p-6" style={{ width: '400px' }}>
            <h3 className="font-bold text-lg mb-4">Entregar Actividad</h3>
            <p className="text-sm text-muted mb-4">{selectedTask.titulo}</p>
            <form onSubmit={handleStudentUpload} className="flex-col gap-4" style={{ display: 'flex' }}>
              <div className="p-4 border-dashed" style={{ borderWidth: '2px', borderColor: 'var(--border-color)', borderStyle: 'dashed', textAlign: 'center', borderRadius: 'var(--radius-sm)' }}>
                <p className="text-muted text-sm">Arrastra tu archivo aquí o haz clic para subir</p>
                <input type="file" required style={{ marginTop: '1rem' }} />
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <button type="button" onClick={() => setShowStudentUploadModal(false)} className="btn btn-secondary">Cancelar</button>
                <button type="submit" className="btn btn-primary">Enviar Entrega</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showGradeModal && selectedTask && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div className="card p-6" style={{ width: '600px', maxHeight: '80vh', overflowY: 'auto' }}>
            <h3 className="font-bold text-lg mb-2">Monitor de Entregas</h3>
            <p className="text-sm text-muted mb-4">Tarea: {selectedTask.titulo}</p>
            
            {selectedTask.entregas.length === 0 ? (
               <p className="text-muted text-center py-4">Aún no hay entregas de estudiantes.</p>
            ) : (
              <form onSubmit={handleGradeSubmit} className="flex-col gap-4" style={{ display: 'flex' }}>
                <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '0.5rem' }}>Estudiante</th>
                      <th style={{ padding: '0.5rem' }}>Archivo</th>
                      <th style={{ padding: '0.5rem' }}>Calificación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedTask.entregas.map((ent, idx) => (
                       <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                         <td style={{ padding: '0.5rem', fontWeight: 'bold' }}>{ent.alumno}</td>
                         <td style={{ padding: '0.5rem' }}><button type="button" onClick={(e) => handleDownload(e, ent.archivo)} className="font-semibold" style={{ color: 'var(--accent-primary)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }} title="Haz clic para descargar">{ent.archivo}</button></td>
                         <td style={{ padding: '0.5rem' }}>
                            <input 
                              type="number" min="0" max="100" 
                              className="input" style={{ width: '80px', padding: '0.25rem' }} 
                              placeholder="0"
                              value={gradesInput[ent.alumno] !== undefined ? gradesInput[ent.alumno] : ''}
                              onChange={(e) => setGradesInput({...gradesInput, [ent.alumno]: e.target.value})}
                            />
                         </td>
                       </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex gap-2 justify-end mt-4">
                  <button type="button" onClick={() => setShowGradeModal(false)} className="btn btn-secondary">Cerrar</button>
                  <button type="submit" className="btn btn-primary">Guardar Calificaciones</button>
                </div>
              </form>
            )}

            {selectedTask.entregas.length === 0 && (
              <div className="flex justify-end mt-4">
                 <button type="button" onClick={() => setShowGradeModal(false)} className="btn btn-secondary">Cerrar</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CourseDetail;
