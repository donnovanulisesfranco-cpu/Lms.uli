import React, { useEffect, useState } from 'react';
import { BookOpen, AlertCircle, Quote, MessageSquare, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const Dashboard = ({ session }) => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [advice, setAdvice] = useState('');
  
  const userSeed = session?.user?.email || 'Estudiante';
  const userRole = session?.user?.user_metadata?.role || 'estudiante';
  const userName = userSeed.split('@')[0];
  const avatarUrl = `https://api.dicebear.com/7.x/initials/svg?seed=${userSeed}&backgroundColor=3b82f6`;

  // Mock Messaging State
  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem('lms_mock_msgs');
    if (saved) return JSON.parse(saved);
    return [{ id: 1, sender: 'Docente Juan', text: '¡Bienvenidos al curso, cualquier duda envíenme mensaje por aquí!', role: 'docente' }];
  });
  const [newMsg, setNewMsg] = useState('');

  useEffect(() => {
     localStorage.setItem('lms_mock_msgs', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    const fetchMyCourses = async () => {
      try {
        const id_usuario = session?.user?.id_usuario || localStorage.getItem('mockUserId');
        if (!id_usuario) {
           setCourses([]);
           setLoading(false);
           return;
        }

        if (userRole === 'administrador' || userRole === 'docente') {
           // Fetch courses they teach
           const { data: myTeaching } = await supabase.from('cursos').select('id_curso, nombre, unidades(tareas(id_tarea))').eq('id_docente', id_usuario);
           const formatted = (myTeaching || []).map(c => {
               // Assuming a teacher has 100% completion in their own courses or N/A
               return { id_curso: c.id_curso, nombre: c.nombre, avance: 100, isTeacher: true };
           });
           setCourses(formatted);
        } else {
           // Fetch courses they are enrolled in
           const { data: enrolled } = await supabase.from('inscripciones')
               .select(`cursos(id_curso, nombre, unidades(tareas(id_tarea, entregas(id_usuario))))`)
               .eq('id_usuario', id_usuario);
               
           const formatted = (enrolled || []).filter(e => e.cursos).map(e => {
               const c = e.cursos;
               let totalTareas = 0;
               let entregadas = 0;
               if (c.unidades) {
                   c.unidades.forEach(u => {
                      if (u.tareas) {
                          totalTareas += u.tareas.length;
                          u.tareas.forEach(t => {
                             if (t.entregas && t.entregas.some(ent => Number(ent.id_usuario) === Number(id_usuario))) {
                                entregadas++;
                             }
                          });
                      }
                   });
               }
               const avance = totalTareas > 0 ? Math.round((entregadas / totalTareas) * 100) : 0;
               return { id_curso: c.id_curso, nombre: c.nombre, avance: avance };
           });
           setCourses(formatted);
        }
        setLoading(false);
      } catch (err) {
        console.error(err);
        setLoading(false);
      }
    };
    fetchMyCourses();

    // Fetch Motivational Quote/Advice (External API)
    fetch('https://api.adviceslip.com/advice')
      .then(res => res.json())
      .then(data => setAdvice(data.slip.advice))
      .catch(err => console.error(err));
  }, []);

  const handleSendMsg = (e) => {
    e.preventDefault();
    if (!newMsg.trim()) return;
    setMessages([...messages, { id: Date.now(), sender: userName, text: newMsg, role: userRole }]);
    setNewMsg('');
  };

  return (
    <div className="layout-container">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-xl font-bold">Panel de {userRole.charAt(0).toUpperCase() + userRole.slice(1)}</h1>
          <p className="text-muted text-sm mt-1">¡Bienvenido de nuevo, {userName}!</p>
        </div>
        <img src={avatarUrl} alt="Avatar" width="48" height="48" style={{ borderRadius: '50%', border: '2px solid var(--accent-primary)' }} />
      </div>

      {advice && userRole === 'estudiante' && (
        <div className="card p-4 mb-6" style={{ backgroundColor: 'var(--accent-light)', borderColor: 'var(--accent-primary)', display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <Quote className="text-primary" size={32} />
          <p className="font-medium italic" style={{ color: 'var(--accent-primary)' }}>"{advice}"</p>
        </div>
      )}

      {userRole === 'administrador' && (
         <div className="card p-4 mb-6 bg-surface-hover flex justify-between items-center" style={{ borderLeft: '4px solid var(--accent-primary)' }}>
            <span className="font-semibold gap-2 flex items-center"><AlertCircle className="text-primary" /> Funciones de Administrador</span>
            <button className="btn btn-secondary">Gestionar Usuarios</button>
         </div>
      )}
      
      <div className="grid gap-6 mt-6" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        
        {/* Progress Card */}
        <div className="card p-6" style={{ padding: '1.5rem' }}>
          <h3 className="font-semibold text-lg flex items-center gap-2">
            <BookOpen className="text-primary" />
            Mis Cursos
          </h3>
          <p className="text-muted mt-2">Cursos en los que estás inscrito actualmente.</p>
          
          <div className="mt-4 flex-col gap-4" style={{ display: 'flex' }}>
            {loading ? (
              <p>Cargando cursos...</p>
            ) : courses.length === 0 ? (
              <p className="text-muted text-sm pb-2">No estás involucrado en ningún curso todavía. Explora el Catálogo.</p>
            ) : (
              courses.map((c) => (
                <Link to={`/courses/${c.id_curso}`} key={c.id_curso} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="p-4 border rounded" style={{ borderColor: 'var(--border-color)', borderWidth: '1px', borderStyle: 'solid', borderRadius: 'var(--radius-sm)', cursor: 'pointer', transition: 'background-color 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>{c.nombre} {c.isTeacher ? '(Profesor)' : ''}</span>
                      <span className="text-sm font-bold text-primary">{c.avance}%</span>
                    </div>
                    <div style={{ width: '100%', backgroundColor: 'var(--border-color)', height: '8px', borderRadius: '4px' }}>
                      <div style={{ width: `${c.avance}%`, backgroundColor: c.avance === 100 ? 'var(--success)' : 'var(--accent-primary)', height: '100%', borderRadius: '4px', transition: 'width 0.3s ease' }}></div>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Pending Tasks / Notifications */}
        <div className="card p-6" style={{ padding: '1.5rem' }}>
          <h3 className="font-semibold text-lg flex items-center gap-2">
            <AlertCircle className="text-warning" />
            Tareas Pendientes
          </h3>
          <p className="text-muted mt-2">Actividades con fecha límite próxima.</p>
          
          <ul className="mt-4 flex-col gap-2" style={{ display: 'flex' }}>
            <li className="p-3 bg-warning text-sm rounded flex items-center gap-2" style={{ backgroundColor: 'rgba(245, 158, 11, 0.1)', color: 'var(--warning)', borderRadius: 'var(--radius-sm)' }}>
               Entrega final de Interfaz - Vence mañana
            </li>
          </ul>
        </div>

        {/* Módulo de Mensajería Directa */}
        <div className="card p-6" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column' }}>
           <h3 className="font-semibold text-lg flex items-center gap-2 mb-4">
             <MessageSquare className="text-secondary" />
             {userRole === 'estudiante' ? 'Chat Directo con Docente' : 'Bandeja de Comunicación'}
           </h3>
           <div className="flex-grow mb-4 p-2" style={{ height: '220px', overflowY: 'auto', backgroundColor: '#f9fafb', borderRadius: 'var(--radius-sm)' }}>
              {messages.map(m => (
                 <div key={m.id} className="mb-2" style={{ textAlign: m.sender === userName ? 'right' : 'left' }}>
                    <span className="text-xs text-muted block mb-1">{m.sender} ({m.role})</span>
                    <span className="inline-block p-2 rounded" style={{ backgroundColor: m.sender === userName ? 'var(--accent-primary)' : '#e5e7eb', color: m.sender === userName ? 'white' : '#1f2937', maxWidth: '85%', wordBreak: 'break-word', fontSize: '0.875rem' }}>
                       {m.text}
                    </span>
                 </div>
              ))}
           </div>
           <form onSubmit={handleSendMsg} className="flex gap-2 mt-auto">
             <input type="text" value={newMsg} onChange={e=>setNewMsg(e.target.value)} placeholder="Escribe un mensaje..." className="input flex-grow" style={{ minWidth: 0 }} />
             <button type="submit" className="btn btn-primary" style={{ padding: '0.5rem 1rem' }}><Send size={18}/></button>
           </form>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
