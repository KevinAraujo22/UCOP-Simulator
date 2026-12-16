import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { setApiBase } from '@client/api';
import { AuthProvider } from '@client/auth';
import { ErrorBoundary } from '@ui/common/ErrorBoundary';
import '@fontsource/press-start-2p';
import '@fontsource/vt323';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import '@ui/theme/base.css';
import '@ui/theme/table.css';
import './site.css';
import { App } from './App';

// Servidor das mesas. Vazio = mesma origem (em desenvolvimento, o Vite repassa para o servidor local).
setApiBase(import.meta.env.VITE_UCOP_SERVER ?? '');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
