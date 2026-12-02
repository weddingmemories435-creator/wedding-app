import 'dotenv/config';

import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import fotosRoutes from './routes/fotos.routes.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// La carpeta temporal no existe en un deploy nuevo.
fs.mkdirSync('temp', { recursive: true });

// Render está detrás de un proxy: así req.ip es la IP real del visitante.
app.set('trust proxy', 1);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

const origenesPermitidos = process.env.FRONTEND_URL
  ?.split(',')
  .map(origen => origen.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (!origenesPermitidos?.length) {
  console.warn('FRONTEND_URL no está definida: CORS queda abierto a cualquier origen.');
}

app.use(cors({
  origin: origenesPermitidos?.length ? origenesPermitidos : true
}));

// Lo consulta el monitor para que el servicio no se duerma.
app.get('/health', (_req, res) => {
  res.status(200).send('ok');
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    application: 'Wedding Memories API'
  });
});

app.use(express.json({ limit: '1mb' }));

// En un salón todos los invitados salen por la misma IP (el WiFi del lugar),
// así que el límite tiene que ser amplio o se bloquean entre ellos.
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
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

// Un solo listen (antes había dos).
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Wedding Memories API funcionando en el puerto ${PORT}`);
});
