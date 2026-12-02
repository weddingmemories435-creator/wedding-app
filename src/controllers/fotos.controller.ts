import { Request, Response } from 'express';
import fs from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

import {
  subirOriginal,
  subirMiniatura,
  eliminarArchivo,
  obtenerArchivo
} from '../services/drive.service.js';

import {
  registrarFoto,
  listarFotos,
  buscarFoto,
  borrarRegistroFoto
} from '../services/firebase.service.js';

import { generarMiniatura } from '../services/miniaturas.service.js';

// Borra un archivo de Drive; si ya no existe (404) no es un error,
// pero cualquier otro problema (permisos, red) sí se informa.
async function borrarSiExiste(fileId: string): Promise<void> {
  try {
    await eliminarArchivo(fileId);
  } catch (error: any) {
    const estado = Number(error?.status ?? error?.code);
    if (estado !== 404) throw error;
  }
}

export async function subirFoto(
  req: Request,
  res: Response
) {

  const archivo = req.file;

  if (!archivo) {
    return res.status(400).json({
      message: 'No se recibió ninguna fotografía.'
    });
  }

  let originalId: string | undefined;
  let miniaturaId: string | undefined;

  try {

    const miniatura = await generarMiniatura(archivo.path);

    originalId = await subirOriginal(archivo);

    miniaturaId = await subirMiniatura(
      archivo.filename,
      miniatura
    );

    const id = await registrarFoto({
      nombre: archivo.originalname,
      mimeType: archivo.mimetype,
      tamanio: archivo.size,
      driveFileId: originalId,
      thumbnailDriveFileId: miniaturaId,
      fechaCarga: new Date().toISOString(),
      estado: 'disponible'
    });

    return res.status(201).json({
      message: 'Fotografía guardada correctamente.',
      id
    });

  } catch (error) {

    // Evitamos dejar archivos huérfanos en Drive.
    if (miniaturaId) {
      await eliminarArchivo(miniaturaId).catch(() => {});
    }

    if (originalId) {
      await eliminarArchivo(originalId).catch(() => {});
    }

    console.error('Error al subir fotografía:', error);

    return res.status(500).json({
      message: 'No se pudo guardar la fotografía.'
    });

  } finally {

    await fs.unlink(archivo.path).catch(() => {});
  }
}

export async function obtenerGaleria(
  _req: Request,
  res: Response
) {

  try {
    const fotos = await listarFotos();

    // Que el navegador nunca reutilice una lista vieja.
    res.setHeader('Cache-Control', 'no-store');

    return res.json(fotos);

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: 'No se pudo cargar la galería.'
    });
  }
}

export async function obtenerMiniatura(
  req: Request,
  res: Response
) {

  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const foto = await buscarFoto(id);

    if (foto.estado !== 'disponible') {
      return res.status(404).end();
    }

    const archivo = await obtenerArchivo(
      foto.thumbnailDriveFileId
    );

    res.setHeader('Content-Type', 'image/jpeg');
    // La miniatura de un id nunca cambia: puede guardarse un día en el navegador.
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    await pipeline(archivo.data, res);

  } catch (error) {
    console.error('Error al obtener miniatura:', error);

    if (!res.headersSent) {
      res.status(404).json({
        message: 'Miniatura no encontrada.'
      });
    }
  }
}

export async function obtenerGaleriaAdmin(
  _req: Request,
  res: Response
) {

  try {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(await listarFotos());
  } catch {
    return res.status(500).json({
      message: 'Error al consultar fotografías.'
    });
  }
}

export async function descargarOriginal(
  req: Request,
  res: Response
) {

  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const foto = await buscarFoto(id);
    const archivo = await obtenerArchivo(foto.driveFileId);

    res.setHeader('Content-Type', foto.mimeType);

    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(foto.nombre)}`
    );

    await pipeline(archivo.data, res);

  } catch (error) {
    console.error('Error al descargar original:', error);

    if (!res.headersSent) {
      res.status(404).json({
        message: 'Fotografía no encontrada.'
      });
    }
  }
}

export async function eliminarFoto(
  req: Request,
  res: Response
) {

  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const foto = await buscarFoto(id);

    // Si Drive falla por algo que no sea "no existe", se corta acá y el
    // registro se conserva: así nunca queda un archivo huérfano en Drive.
    await borrarSiExiste(foto.driveFileId);
    await borrarSiExiste(foto.thumbnailDriveFileId);

    await borrarRegistroFoto(id);

    return res.json({
      message: 'Fotografía eliminada correctamente.'
    });

  } catch (error) {

    console.error(error);

    return res.status(500).json({
      message: 'No se pudo eliminar la fotografía.'
    });
  }
}
