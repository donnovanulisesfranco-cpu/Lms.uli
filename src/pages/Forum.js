import React, { useState, useEffect } from 'react';
import { MessageSquare, User } from 'lucide-react';
import { supabase } from '../lib/supabase';

const Forum = ({ session }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [globalForoId, setGlobalForoId] = useState(null);
  
  const [dynamicUserId, setDynamicUserId] = useState(session?.user?.id_usuario ? Number(session.user.id_usuario) : (Number(localStorage.getItem('mockUserId')) || 0));

  const fetchGlobalForum = async () => {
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

         let { data: forosDataList } = await supabase.from('foros')
            .select(`*, mensajes(*, usuarios(nombre, roles(nombre)))`)
            .is('id_curso', null)
            .order('id_foro', { ascending: true })
            .limit(1);

         let foroData = forosDataList && forosDataList.length > 0 ? forosDataList[0] : null;

         if (!foroData) {
            const { data: newF } = await supabase.from('foros').insert([{ titulo: 'Foro General de Ayuda' }]).select().single();
            foroData = { ...newF, mensajes: [] };
         }
         
         setGlobalForoId(foroData.id_foro);
         
         const mPosts = (foroData.mensajes || []).map(m => ({
            id: m.id_mensaje,
            author: m.usuarios?.nombre || "Anónimo",
            role: m.usuarios?.roles?.nombre || "Estudiante",
            text: m.contenido,
            date: new Date(m.fecha_publicacion).toLocaleString()
         }));
         setMessages(mPosts);
      } catch (err) {
         console.error('Error fetching global forum', err);
      }
  };

  useEffect(() => {
     fetchGlobalForum();
     // eslint-disable-next-line
  }, [session]);

  const handlePost = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !dynamicUserId || !globalForoId) return;
    
    try {
        await supabase.from('mensajes').insert([{
           contenido: newMessage,
           id_usuario: dynamicUserId,
           id_foro: globalForoId
        }]);
        setNewMessage('');
        fetchGlobalForum();
    } catch(err) {
        alert(err.message);
    }
  };

  return (
    <div className="layout-container">
      <div className="flex items-center gap-2 mb-6">
        <MessageSquare className="text-primary" size={28} />
        <h1 className="text-xl font-bold">Foro General del Módulo</h1>
      </div>

      <div className="flex-col gap-4 mb-6" style={{ display: 'flex' }}>
        {messages.map(msg => (
          <div key={msg.id} className="card p-4" style={{ backgroundColor: msg.role?.toLowerCase() === 'docente' || msg.role?.toLowerCase() === 'administrador' ? 'var(--surface-hover)' : 'var(--surface)'}}>
             <div className="flex items-center gap-2 mb-2">
                <div style={{ backgroundColor: 'var(--accent-light)', padding: '0.5rem', borderRadius: '50%' }}>
                  <User size={16} className="text-primary" />
                </div>
                <div>
                   <span className="font-semibold">{msg.author}</span>
                   <span className="text-xs text-muted ml-2" style={{ backgroundColor: 'var(--border-color)', padding: '0.1rem 0.5rem', borderRadius: '1rem', textTransform: 'capitalize' }}>{msg.role}</span>
                </div>
                <span className="text-xs text-muted ml-auto">{msg.date}</span>
             </div>
             <p className="mt-2 text-sm">{msg.text}</p>
          </div>
        ))}
        {messages.length === 0 && <p className="text-muted text-center py-4">Aún no hay mensajes en el foro general.</p>}
      </div>

      <form onSubmit={handlePost} className="card p-4 flex gap-4">
        <textarea 
          className="input" 
          placeholder="Escribe tu mensaje o respuesta..." 
          rows="2"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          style={{ resize: 'none', flexGrow: 1 }}
        ></textarea>
        <button type="submit" className="btn btn-primary items-center self-end">Enviar</button>
      </form>
    </div>
  );
};

export default Forum;
