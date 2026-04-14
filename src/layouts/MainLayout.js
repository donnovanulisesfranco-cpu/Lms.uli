import React, { useState, useEffect } from 'react';
import { Outlet, Link } from 'react-router-dom';
import { Moon, Sun, BookOpen, LogOut, LogIn } from 'lucide-react';
import { supabase } from '../lib/supabase';

const MainLayout = ({ session }) => {
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark(!isDark);

  const handleLogout = async () => {
    localStorage.removeItem('mockSession');
    await supabase.auth.signOut();
    window.location.href = '/login';
  };

  return (
    <div className="min-h-screen">
      <header style={{ borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--surface)' }}>
        <div className="layout-container flex items-center justify-between" style={{ padding: '1rem 2rem' }}>
          <Link to="/" className="flex items-center gap-2" style={{ color: 'var(--text-primary)', fontWeight: 'bold', fontSize: '1.25rem' }}>
            <BookOpen className="text-primary" />
            <span>LMS ULISES</span>
          </Link>

          <nav className="flex items-center gap-6">
            {session ? (
               <>
                 <Link to="/dashboard" className="text-muted" style={{ fontWeight: 500 }}>Panel</Link>
                 <Link to="/courses" className="text-muted" style={{ fontWeight: 500 }}>Cursos</Link>
                 <Link to="/videocall" className="text-muted flex items-center gap-1" style={{ fontWeight: 500, color: 'var(--primary)' }}>Videollamada</Link>
                 <button onClick={handleLogout} className="btn btn-secondary">
                   <LogOut size={18} />
                   Salir
                 </button>
               </>
            ) : (
                <Link to="/login" className="btn btn-primary">
                  <LogIn size={18} />
                  Ingresar
                </Link>
            )}
            
            <button onClick={toggleTheme} className="btn btn-secondary" style={{ padding: '0.5rem', borderRadius: '50%' }} title="Cambiar tema">
              {isDark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </nav>
        </div>
      </header>

      <main>
        <Outlet />
      </main>
    </div>
  );
};

export default MainLayout;
