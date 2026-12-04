import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const basePath = env.VITE_BASE_PATH || '/dashboard/';

  return {
    base: basePath.endsWith('/') ? basePath : `${basePath}/`,
    plugins: [
      react(),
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
      outDir: 'dist',
      sourcemap: false,
    },
  };
});
