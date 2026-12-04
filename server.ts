import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './src/server/app.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readCliArg(flag: string): string | undefined {
  const prefix = `${flag}=`;
  for (let i = 2; i < process.argv.length; i += 1) {
    const arg = process.argv[i];
    if (arg === flag && i + 1 < process.argv.length) {
      return process.argv[i + 1];
    }
    if (arg.startsWith(prefix)) {
      return arg.slice(prefix.length);
    }
  }
  return undefined;
}

function resolveListenPort(): number {
  const cliPort = Number(readCliArg('--port'));
  if (Number.isInteger(cliPort) && cliPort > 0) {
    return cliPort;
  }

  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;

  if (Number.isInteger(envPort) && envPort > 0) {
    if (process.env.NODE_ENV !== 'production' && nginxPort > 0 && envPort === nginxPort) {
      return defaultAppPort;
    }
    return envPort;
  }

  return defaultAppPort;
}

function resolveListenHost(): string {
  return readCliArg('--host') || process.env.HOST || '0.0.0.0';
}

async function startServer() {
  const port = resolveListenPort();
  const host = resolveListenHost();
  const { app } = createApiApp();
  const httpServer = http.createServer(app);
  let viteInstance: { middlewares: express.RequestHandler; close: () => Promise<void> } | null =
    null;

  if (process.env.NODE_ENV !== 'production') {
    let viteError: unknown = null;
    const viteReadyPromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
          },
          appType: 'spa',
        })
      )
      .then((vite) => {
        viteInstance = vite;
        return vite;
      })
      .catch((err) => {
        viteError = err;
        console.error('Failed to initialize Vite dev middleware:', err);
        throw err;
      });

    app.use(async (req, res, next) => {
      if (viteInstance) {
        viteInstance.middlewares(req, res, next);
        return;
      }
      if (viteError) {
        next(viteError);
        return;
      }
      try {
        const vite = await viteReadyPromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, host, () => {
      httpServer.off('error', reject);
      console.log(`PrepOS server listening on http://localhost:${port}`);
      resolve();
    });
  });

  const shutdown = () => {
    void (async () => {
      try {
        if (viteInstance) {
          await viteInstance.close();
        }
      } catch {
        // ignore close errors during shutdown
      }
      httpServer.close(() => {
        process.exit(0);
      });
      setTimeout(() => process.exit(0), 1500).unref();
    })();
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start PrepOS server:', err);
  process.exit(1);
});
