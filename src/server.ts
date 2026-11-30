import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import fotosRoutes from './routes/fotos.routes.js';

import fs from 'node:fs';


const app = express();

const PORT = Number(process.env.PORT || 3000);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

fs.mkdirSync('temp', { recursive: true });   // la carpeta no existe en un deploy nuevo

app.set('trust proxy', 1);                   // Render está detrás de un proxy

app.get('/health', (_req, res) => {          // lo consulta el monitor
  res.status(200).send('ok');
});

app.use(cors({
  origin: process.env.FRONTEND_URL?.split(',')   // solo tu frontend, no "*"
}));

const puerto = Number(process.env.PORT) || 3000; // Render te asigna el puerto
app.listen(puerto, '0.0.0.0', () => {
  console.log(`API funcionando en el puerto ${puerto}`);
});
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    application: 'Wedding Memories API'
  });
});

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    message: 'Demasiados intentos. Esperá unos minutos.'
  }
});

app.use('/api/fotos/subir', uploadLimiter);

app.use('/api/fotos', fotosRoutes);

app.use((
  error: any,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction
) => {

  console.error(error);

  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      message: 'La fotografía supera el tamaño permitido.'
    });
  }

  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({
      message: 'Solo se permite una fotografía por solicitud.'
    });
  }

  return res.status(400).json({
    message: error.message || 'Error al procesar la solicitud.'
  });
});

app.listen(PORT, () => {
  console.log(`Wedding Memories API funcionando en http://localhost:${PORT}`);
});
