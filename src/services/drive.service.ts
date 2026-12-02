import { drive, DRIVE_FOLDER_ID } from '../config/google-drive.config.js';
import fs from 'node:fs';
import { Readable } from 'node:stream';

const MIME_CARPETA = 'application/vnd.google-apps.folder';

// Estructura en Drive:
//   Wedding_Memories/         (carpeta existente: GOOGLE_DRIVE_FOLDER_ID)
//   ├── Originales/           fotos tal como las subió cada invitado
//   └── Miniaturas/           versiones livianas que usa la galería
const CARPETA_ORIGINALES = 'Originales';
const CARPETA_MINIATURAS = 'Miniaturas';

// Se guarda la promesa (no solo el ID) para que dos subidas simultáneas
// al arrancar no creen la carpeta dos veces.
const carpetas = new Map<string, Promise<string>>();

function obtenerCarpeta(nombre: string): Promise<string> {
  let promesa = carpetas.get(nombre);

  if (!promesa) {
    promesa = buscarOCrearCarpeta(nombre).catch(error => {
      carpetas.delete(nombre); // si falló, que el próximo intento vuelva a probar
      throw error;
    });
    carpetas.set(nombre, promesa);
  }

  return promesa;
}

async function buscarOCrearCarpeta(nombre: string): Promise<string> {
  const existente = await drive.files.list({
    q:
      `'${DRIVE_FOLDER_ID}' in parents` +
      ` and name = '${nombre}'` +
      ` and mimeType = '${MIME_CARPETA}'` +
      ` and trashed = false`,
    fields: 'files(id)',
    pageSize: 1
  });

  const idExistente = existente.data.files?.[0]?.id;
  if (idExistente) return idExistente;

  const creada = await drive.files.create({
    requestBody: {
      name: nombre,
      mimeType: MIME_CARPETA,
      parents: [DRIVE_FOLDER_ID]
    },
    fields: 'id'
  });

  if (!creada.data.id) {
    throw new Error(`No se pudo crear la carpeta ${nombre}.`);
  }

  return creada.data.id;
}

export async function subirOriginal(
  archivo: Express.Multer.File
): Promise<string> {

  const carpeta = await obtenerCarpeta(CARPETA_ORIGINALES);

  const respuesta = await drive.files.create({
    requestBody: {
      name: archivo.originalname,
      mimeType: archivo.mimetype,
      parents: [carpeta]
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

  const carpeta = await obtenerCarpeta(CARPETA_MINIATURAS);

  const respuesta = await drive.files.create({
    requestBody: {
      name: `miniatura_${nombre}.jpg`,
      mimeType: 'image/jpeg',
      parents: [carpeta]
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
