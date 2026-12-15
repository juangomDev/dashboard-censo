import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from './components/layout/AppShell';
import { PageLoading } from './components/charts/ChartPanel';
import {
  AccessDeniedGate,
  AuthCheckingGate,
  AuthErrorGate,
  LoginGate,
} from './components/auth/LoginGate';
import { clearSession, logoutFromDashboard } from './services/auth/sessionStore';
import { APP_CONFIG } from './config/env';
import { ApiAuthError, fetchCensusCatalog, probeDefaultCensusAuth } from './services/api/censusApi';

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

type AuthGateState =
  | { kind: 'checking' }
  | { kind: 'ready' }
  | { kind: 'login' }
  | { kind: 'forbidden' }
  | { kind: 'error'; message: string };

export function App() {
  const [authState, setAuthState] = useState<AuthGateState>({ kind: 'checking' });

  const runAuthProbe = useCallback(async () => {
    setAuthState({ kind: 'checking' });
    const editions = APP_CONFIG.isSingleCensus2024
      ? null
      : await fetchCensusCatalog().catch(() => null);
    const defaultEd = editions?.find((e) => e.isDefault) ?? editions?.[0];
    const targetShortCode = defaultEd?.tables.territorio || APP_CONFIG.tables.territorio;
    const result = await probeDefaultCensusAuth(targetShortCode);

    if (result.status === 'ready') setAuthState({ kind: 'ready' });
    else if (result.status === 'login') setAuthState({ kind: 'login' });
    else if (result.status === 'forbidden') setAuthState({ kind: 'forbidden' });
    else setAuthState({ kind: 'error', message: result.message });
  }, []);

  useEffect(() => {
    void runAuthProbe();
  }, [runAuthProbe]);

  useEffect(() => {
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (
        event.type === 'updated' &&
        event.action.type === 'error' &&
        event.action.error instanceof ApiAuthError
      ) {
        if (event.action.error.status === 403) {
          setAuthState({ kind: 'forbidden' });
        } else {
          clearSession();
          setAuthState({ kind: 'login' });
        }
      }
    });
    return unsubscribe;
  }, []);

  if (authState.kind === 'checking') {
    return <AuthCheckingGate />;
  }

  if (authState.kind === 'login') {
    return (
      <LoginGate
        onSuccess={() => {
          queryClient.clear();
          void runAuthProbe();
        }}
      />
    );
  }

  if (authState.kind === 'forbidden') {
    return (
      <AccessDeniedGate
        onSwitchAccount={() => {
          logoutFromDashboard();
          queryClient.clear();
          setAuthState({ kind: 'login' });
        }}
        onRetry={() => {
          queryClient.clear();
          void runAuthProbe();
        }}
      />
    );
  }

  if (authState.kind === 'error') {
    return (
      <AuthErrorGate
        message={authState.message}
        onRetry={() => {
          void runAuthProbe();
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
                    logoutFromDashboard();
                    queryClient.clear();
                    void runAuthProbe();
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
