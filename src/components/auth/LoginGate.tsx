import { useState, type FormEvent } from 'react';
import { APP_CONFIG } from '../../config/env';
import { loginWithBoveda } from '../../services/auth/sessionStore';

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
          {error && <div className="login-error">{error}</div>}
          <button type="submit" className="login-submit" disabled={loading}>
            {loading ? 'Verificando...' : 'Ingresar al Atlas'}
          </button>
        </form>
      </div>
    </div>
  );
}
