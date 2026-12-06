import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/tokens.css';
import './styles/shell.css';
import './styles/charts.css';
import './styles/print.css';
import './styles/utilities.css';

// Normaliza el favicon de Bóveda dentro de un lienzo cuadrado 64x64 sin deformar su aspect ratio
(() => {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link?.href || link.href.startsWith('data:')) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h || w === h) return;
    const size = 64;
    const scale = Math.min(size / w, size / h);
    const dw = w * scale;
    const dh = h * scale;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
    try {
      link.href = canvas.toDataURL('image/png');
    } catch {
      // Si CORS bloquea toDataURL, se conserva la URL original sin romper nada
    }
  };
  img.src = link.href;
})();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
