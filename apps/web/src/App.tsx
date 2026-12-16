import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@client/auth';
import { AuthPage } from '@ui/pages/AuthPage';
import { TablePage } from '@ui/pages/TablePage';
import { CharactersPage } from './pages/CharactersPage';
import { PlayPage } from './pages/PlayPage';
import { Shell } from './Shell';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="center-screen muted">Carregando…</div>;
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export function App() {
  return (
    <Routes>
      {/* A mesa ocupa a tela toda, sem a barra lateral. */}
      <Route
        path="/mesa/:campaignId"
        element={
          <RequireAuth>
            <TablePage />
          </RequireAuth>
        }
      />
      <Route element={<Shell />}>
        <Route path="/jogar" element={<PlayPage />} />
        <Route path="/personagens" element={<CharactersPage />} />
        <Route path="/entrar" element={<AuthPage />} />
        {/* Os links "voltar" da mesa apontam para /campanhas. */}
        <Route path="/campanhas" element={<Navigate to="/jogar" replace />} />
        <Route path="*" element={<Navigate to="/jogar" replace />} />
      </Route>
    </Routes>
  );
}
