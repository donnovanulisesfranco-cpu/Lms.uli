import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';

const NotFound = () => {
  return (
    <div className="layout-container flex justify-center items-center" style={{ minHeight: '60vh', flexDirection: 'column', textAlign: 'center' }}>
      <AlertTriangle size={64} className="text-danger mb-4" />
      <h1 className="text-3xl font-bold mb-2">404 - Página no encontrada</h1>
      <p className="text-muted mb-6">Lo sentimos, la ruta a la que intentas acceder no existe o fue movida.</p>
      <Link to="/" className="btn btn-primary">
        Volver al Inicio
      </Link>
    </div>
  );
};

export default NotFound;
