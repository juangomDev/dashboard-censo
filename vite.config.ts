import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const basePath = env.VITE_BASE_PATH || '/dashboard/';
  const outDir = env.VITE_OUT_DIR || 'dist';
  const appTitle = env.VITE_APP_TITLE || 'Censo Básico 2024 — INE Venezuela';

  return {
    base: basePath.endsWith('/') ? basePath : `${basePath}/`,
    plugins: [
      react(),
      {
        name: 'inject-app-title',
        transformIndexHtml(html) {
          return html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${appTitle}</title>`);
        },
      },
      {
        name: 'redirect-base-without-slash',
        configureServer(server) {
          const clean = basePath.replace(/\/+$/, '');
          server.middlewares.use((req, res, next) => {
            if (req.url === clean) {
              res.writeHead(301, { Location: `${clean}/` });
              res.end();
              return;
            }
            next();
          });
        },
      },
    ],
    build: {
      outDir,
      sourcemap: false,
    },
  };
});
