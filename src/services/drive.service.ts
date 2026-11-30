import { drive, DRIVE_FOLDER_ID } from '../config/google-drive.config.js';
import fs from 'node:fs';
import { Readable } from 'node:stream';

export async function subirOriginal(
  archivo: Express.Multer.File
): Promise<string> {

  const respuesta = await drive.files.create({
    requestBody: {
      name: archivo.originalname,
      mimeType: archivo.mimetype,
      parents: [DRIVE_FOLDER_ID]
    },

    media: {
      mimeType: archivo.mimetype,
      body: fs.createReadStream(archivo.path)
    },

    uploadType: 'resumable',
    fields: 'id,name,mimeType,size'
  });

  if (!respuesta.data.id) {
    throw new Error('No se pudo guardar el original.');
  }

  return respuesta.data.id;
}

export async function subirMiniatura(
  nombre: string,
  contenido: Buffer
): Promise<string> {

  const respuesta = await drive.files.create({
    requestBody: {
      name: `miniatura_${nombre}.jpg`,
      mimeType: 'image/jpeg',
      parents: [DRIVE_FOLDER_ID]
    },

    media: {
      mimeType: 'image/jpeg',
      body: Readable.from(contenido)
    },

    fields: 'id'
  });

  if (!respuesta.data.id) {
    throw new Error('No se pudo guardar la miniatura.');
  }

  return respuesta.data.id;
}

export async function eliminarArchivo(
  fileId: string
): Promise<void> {

  await drive.files.delete({
    fileId
  });
}

export async function obtenerArchivo(
  fileId: string
) {

  return drive.files.get(
    {
      fileId,
      alt: 'media'
    },
    {
      responseType: 'stream'
    }
  );
}
