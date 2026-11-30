import { Router } from 'express';

import { upload } from '../middleware/upload.middleware.js';
import { verificarAdmin } from '../middleware/auth.middleware.js';

import {
  subirFoto,
  obtenerGaleria,
  obtenerMiniatura,
  obtenerGaleriaAdmin,
  descargarOriginal,
  eliminarFoto
} from '../controllers/fotos.controller.js';

const router = Router();

// Invitados
router.post('/subir', upload.single('foto'), subirFoto);

router.get('/', obtenerGaleria);

router.get('/:id/miniatura', obtenerMiniatura);

// Administradores
router.get('/admin', verificarAdmin, obtenerGaleriaAdmin);

router.get('/:id/descargar', verificarAdmin, descargarOriginal);

router.delete('/:id', verificarAdmin, eliminarFoto);

export default router;
