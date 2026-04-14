import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { supabase } from './lib/supabase';
import './index.css';

import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import Forum from './pages/Forum';
import Login from './pages/Login';
import VideoCall from './pages/VideoCall';
import NotFound from './pages/NotFound';

// Pages Placeholder
const Home = () => <div className="layout-container"><h1>Bienvenido a LMS ULISES</h1><p className="text-muted mt-2">Plataforma de aprendizaje moderna.</p></div>;

function App() {
  const [session, setSession] = useState(null);

  useEffect(() => {
    // Soporte para sesión simulada (bypass de rate limit)
    const mockEmail = localStorage.getItem('mockSession');
    const mockRole = localStorage.getItem('mockRole') || 'estudiante';
    const mockUserId = localStorage.getItem('mockUserId');
    if (mockEmail) {
      setSession({ user: { email: mockEmail, user_metadata: { role: mockRole }, id_usuario: mockUserId } });
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
         setSession({ ...session, user: { ...session.user, id_usuario: mockUserId }});
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setSession({ ...session, user: { ...session.user, id_usuario: mockUserId }});
      } else if (!localStorage.getItem('mockSession')) {
        setSession(null);
      }
    });

    // Forced sync for mockSession across reloads
    if (mockEmail && !session) {
      setSession({ user: { email: mockEmail, user_metadata: { role: mockRole }, id_usuario: mockUserId } });
    }

    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Router>
      <Routes>
        <Route element={<MainLayout session={session} />}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard session={session} />} />
          <Route path="/courses" element={<Courses session={session} />} />
          <Route path="/courses/:id" element={<CourseDetail session={session} />} />
          <Route path="/foro" element={<Forum session={session} />} />
          <Route path="/videocall" element={<VideoCall session={session} />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
