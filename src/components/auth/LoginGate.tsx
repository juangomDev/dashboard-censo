import { useState, type FormEvent } from 'react';
import { APP_CONFIG } from '../../config/env';
import { getAuthUser, loginWithBoveda } from '../../services/auth/sessionStore';

interface LoginGateProps {
  onSuccess: () => void;
  reason?: string;
}

export function LoginGate({ onSuccess, reason }: LoginGateProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithBoveda(username, password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-backdrop">
      <div className="login-card">
        <img
          src={APP_CONFIG.bannerUrl}
          alt="INE Venezuela"
          className="login-banner"
        />
        <h2 className="login-title">Acceso Restringido · Censo Básico 2024</h2>
        <p className="login-desc">
          {reason || 'Esta vista preliminar está protegida antes de su publicación oficial. Ingresa con tu cuenta de Bóveda.'}
        </p>
        <form onSubmit={handleSubmit} className="login-form">
          <div className="login-field">
            <label htmlFor="login-user">Usuario</label>
            <input
              id="login-user"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="login-field">
            <label htmlFor="login-pass">Contraseña</label>
            <input
              id="login-pass"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error ? <div className="login-error">{error}</div> : null}
          <button type="submit" className="login-submit" disabled={loading}>
            {loading ? 'Verificando...' : 'Ingresar al Atlas'}
          </button>
        </form>
      </div>
    </div>
  );
}

interface AccessDeniedGateProps {
  onSwitchAccount: () => void;
  onRetry: () => void;
}

export function AccessDeniedGate({ onSwitchAccount, onRetry }: AccessDeniedGateProps) {
  const user = getAuthUser();

  return (
    <div className="login-backdrop">
      <div className="login-card" role="alert">
        <img
          src={APP_CONFIG.bannerUrl}
          alt="INE Venezuela"
          className="login-banner"
        />
        <h2 className="login-title">Sin permisos de acceso · Censo 2024</h2>
        {user ? (
          <div className="login-account-pill">
            Sesión iniciada como <strong>{user.username}</strong>
          </div>
        ) : null}
        <p className="login-desc">
          Tu cuenta de Bóveda es válida, pero no tiene permiso de lectura sobre la carpeta protegida
          del Censo 2024. Solicita acceso a un administrador en Bóveda o cambia de cuenta.
        </p>
        <div className="login-actions">
          <button type="button" className="login-submit" onClick={onSwitchAccount}>
            Cerrar sesión y cambiar de cuenta
          </button>
          <button type="button" className="login-secondary" onClick={onRetry}>
            Reintentar acceso
          </button>
        </div>
      </div>
    </div>
  );
}

interface AuthErrorGateProps {
  message: string;
  onRetry: () => void;
}

export function AuthErrorGate({ message, onRetry }: AuthErrorGateProps) {
  return (
    <div className="login-backdrop">
      <div className="login-card" role="alert">
        <img
          src={APP_CONFIG.bannerUrl}
          alt="INE Venezuela"
          className="login-banner"
        />
        <h2 className="login-title">No se pudo verificar el acceso</h2>
        <p className="login-desc">{message}</p>
        <div className="login-actions">
          <button type="button" className="login-submit" onClick={onRetry}>
            Reintentar
          </button>
        </div>
      </div>
    </div>
  );
}

export function AuthCheckingGate() {
  return (
    <div className="login-backdrop">
      <div className="login-card login-card-checking" role="status" aria-live="polite">
        <div className="loading-spinner" aria-hidden="true" />
        <p className="login-desc" style={{ margin: 0 }}>
          Verificando acceso al Atlas Censal...
        </p>
      </div>
    </div>
  );
}
