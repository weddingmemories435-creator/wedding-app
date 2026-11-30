import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../config/firebase.config.js';

export interface AuthRequest extends Request {
  usuario?: {
    uid: string;
    email?: string;
  };
}

export async function verificarAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'No autorizado.'
      });
    }

    const token = authorization.split(' ')[1];

    const decoded = await adminAuth.verifyIdToken(token);

    if (decoded.admin !== true) {
      return res.status(403).json({
        message: 'No tenés permisos de administrador.'
      });
    }

    req.usuario = {
      uid: decoded.uid,
      email: decoded.email
    };

    next();

  } catch {
    return res.status(401).json({
      message: 'Sesión inválida o vencida.'
    });
  }
}
