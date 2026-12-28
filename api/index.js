let appPromise = null;

async function getApp() {
  if (!appPromise) {
    appPromise = import('./_app.mjs').then((mod) => mod.createStudioApp());
  }
  return appPromise;
}

export default async function handler(req, res) {
  try {
    const app = await getApp();
    return app(req, res);
  } catch (err) {
    appPromise = null;
    console.error('[Vercel API] Initialization failed:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'FUNCTION_INIT_ERROR',
        message: err instanceof Error ? err.message : 'Server initialization failed.',
      })
    );
  }
}
