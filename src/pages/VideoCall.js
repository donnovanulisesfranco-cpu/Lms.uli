import React, { useState } from 'react';
import { Video, Copy, ExternalLink, CheckCircle } from 'lucide-react';

const VideoCall = ({ session }) => {
  const userName = (session?.user?.email || 'Estudiante').split('@')[0];
  const roomName = "LMS_ULISES_SALA_VIRTUAL_GLOBAL";
  const externalLink = `https://meet.jit.si/${roomName}`;

  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(externalLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="layout-container flex justify-center items-center" style={{ minHeight: '80vh', flexDirection: 'column' }}>
      <div className="card w-full mb-4" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
           <h2 className="text-xl font-bold flex items-center gap-2">
             <Video className="text-primary" />
             Sala Virtual Interactiva
           </h2>
           <p className="text-muted text-sm mt-1">Conéctate a la sesión en vivo con tus compañeros y docentes.</p>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <span className="text-sm font-bold p-2 text-primary" style={{ backgroundColor: 'var(--accent-light)', borderRadius: '1rem' }}>
            Conectado como: {userName}
          </span>
          <div className="flex gap-2">
             <button onClick={handleCopyLink} className="btn btn-secondary flex items-center gap-1" title="Copiar enlace de invitación" style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}>
                {copied ? <CheckCircle size={16} className="text-success" /> : <Copy size={16} />} 
                {copied ? '¡Copiado!' : 'Copiar Link Jitsi'}
             </button>
             <a href={externalLink} target="_blank" rel="noreferrer" className="btn btn-primary flex items-center gap-1" style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}>
                <ExternalLink size={16} /> Abrir en Celular
             </a>
          </div>
        </div>
      </div>
      
      <div className="card w-full" style={{ height: '70vh', overflow: 'hidden', padding: 0 }}>
        {/* Usamos el iframe de Jitsi open-source para permitir WebRTC real sin backend */}
        <iframe
            allow="camera; microphone; display-capture; autoplay; clipboard-write"
            src={`https://meet.jit.si/${roomName}#userInfo.displayName="${userName}"&config.prejoinPageEnabled=false`}
            style={{ width: '100%', height: '100%', border: 'none' }}
            title="LMS Virtual Classroom"
        ></iframe>
      </div>
    </div>
  );
};

export default VideoCall;
