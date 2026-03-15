import './styles/tokens.css';
import './styles/textures.css';
import './styles/animations.css';
import './styles/sketchy.css';
import './index.css';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { authStore } from './store/authStore';
import { RegisterPage, LoginPage } from './components/AuthPages';
import { AvatarEditor } from './components/AvatarEditor';
import { RequireAuth, RedirectIfAuth, RequireAvatar } from './components/RouteGuards';
import { ErrorBoundary, UIErrorFallback } from './components/ErrorBoundary';

function RoomPage() {
  return <div style={{ fontFamily: '"Patrick Hand", cursive, sans-serif', padding: 20 }}><h1>My Room</h1><p>Canvas engine will mount here</p></div>;
}

function RoomByHandle() {
  return <div style={{ fontFamily: '"Patrick Hand", cursive, sans-serif', padding: 20 }}><h1>Visiting Room</h1></div>;
}

function HomePage() {
  return <div style={{ fontFamily: '"Patrick Hand", cursive, sans-serif', padding: 20 }}><h1>MoWo — 墨窝</h1></div>;
}

function App() {
  useEffect(() => {
    authStore.getState().initSession();
  }, []);

  return (
    <ErrorBoundary fallback={(err, reset) => <UIErrorFallback error={err} reset={reset} />}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<RedirectIfAuth><LoginPage /></RedirectIfAuth>} />
          <Route path="/register" element={<RedirectIfAuth><RegisterPage /></RedirectIfAuth>} />
          <Route path="/avatar-editor" element={<RequireAuth><AvatarEditor forced /></RequireAuth>} />
          <Route path="/avatar-edit" element={<RequireAuth><AvatarEditor /></RequireAuth>} />
          <Route path="/@:handle" element={<RoomByHandle />} />
          <Route path="/room/:roomId" element={<RoomPage />} />
          <Route path="/" element={<RequireAvatar><HomePage /></RequireAvatar>} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
