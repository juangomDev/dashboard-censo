import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from './components/layout/AppShell';
import { PageLoading } from './components/charts/ChartPanel';
import { LoginGate } from './components/auth/LoginGate';
import { clearSession, getAccessToken } from './services/auth/sessionStore';
import { APP_CONFIG } from './config/env';
import { ApiAuthError } from './services/api/censusApi';

const PanoramaPage = lazy(() => import('./pages/panorama/PanoramaPage'));
const DemografiaPage = lazy(() => import('./pages/demografia/DemografiaPage'));
const EducacionPage = lazy(() => import('./pages/educacion/EducacionPage'));
const ViviendaPage = lazy(() => import('./pages/vivienda/ViviendaPage'));
const ServiciosPage = lazy(() => import('./pages/servicios/ServiciosPage'));
const HogaresPage = lazy(() => import('./pages/hogares/HogaresPage'));
const AnalisisPage = lazy(() => import('./pages/analisis/AnalisisPage'));
const CompararPage = lazy(() => import('./pages/comparar/CompararPage'));
const DatosPage = lazy(() => import('./pages/datos/DatosPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: Infinity,
    },
  },
});

export function App() {
  const [authed, setAuthed] = useState(() => !APP_CONFIG.requireAuth || Boolean(getAccessToken()));

  useEffect(() => {
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error' && event.action.error instanceof ApiAuthError) {
        clearSession();
        setAuthed(false);
      }
    });
    return unsubscribe;
  }, []);

  if (!authed) {
    return (
      <LoginGate
        onSuccess={() => {
          queryClient.clear();
          setAuthed(true);
        }}
      />
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={APP_CONFIG.routerBasename}>
        <Suspense fallback={<PageLoading />}>
          <Routes>
            <Route
              element={
                <AppShell
                  onLogout={() => {
                    queryClient.clear();
                    if (APP_CONFIG.requireAuth) setAuthed(false);
                  }}
                />
              }
            >
              <Route index element={<PanoramaPage />} />
              <Route path="demografia" element={<DemografiaPage />} />
              <Route path="educacion" element={<EducacionPage />} />
              <Route path="vivienda" element={<ViviendaPage />} />
              <Route path="servicios" element={<ServiciosPage />} />
              <Route path="hogares" element={<HogaresPage />} />
              <Route path="analisis" element={<AnalisisPage />} />
              <Route path="comparar" element={<CompararPage />} />
              <Route path="datos" element={<DatosPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
