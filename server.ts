import 'dotenv/config';
import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {extractScorecardWithGemini} from './server/gemini.ts';
import {buildVerifiedScorecard} from './server/scoringEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_COMMENTARY_CHARS = 30000;

async function startServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.post('/api/score', async (req, res) => {
    const rawCommentary =
      typeof req.body?.commentary === 'string' ? req.body.commentary.trim() : '';

    if (!rawCommentary) {
      res.status(400).json({
        error: 'Please paste some ball-by-ball commentary before scoring.',
      });
      return;
    }

    if (rawCommentary.length > MAX_COMMENTARY_CHARS) {
      res.status(400).json({
        error: `Commentary is too long. Please keep it under ${MAX_COMMENTARY_CHARS.toLocaleString()} characters.`,
      });
      return;
    }

    try {
      const extraction = await extractScorecardWithGemini(rawCommentary);
      const result = buildVerifiedScorecard(extraction);
      res.json(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to score the commentary right now.';
      console.error('[/api/score] Error:', err);

      const status =
        typeof (err as {status?: unknown})?.status === 'number'
          ? (err as {status: number}).status
          : 500;

      if (status === 401 || status === 403) {
        res.status(status).json({
          error:
            'API key permission error. Please check your Gemini API key in Settings > Secrets.',
        });
        return;
      }

      if (status === 429) {
        res.status(429).json({
          error:
            'Rate limit reached for the Gemini API. Please wait a moment and try again.',
        });
        return;
      }

      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: message,
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gully Scorecard server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
