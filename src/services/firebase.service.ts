import { db } from '../config/firebase.config.js';
import { FieldValue } from 'firebase-admin/firestore';

export interface FotoDocumento {
  nombre: string;
  mimeType: string;
  tamanio: number;
  driveFileId: string;
  thumbnailDriveFileId: string;
  fechaCarga: string;
  estado: 'disponible' | 'error';
}

const coleccion = db.collection('fotos');

export async function registrarFoto(
  foto: FotoDocumento
): Promise<string> {

  const documento = await coleccion.add({
    ...foto,
    fechaRegistro: FieldValue.serverTimestamp()
  });

  return documento.id;
}

export async function listarFotos() {

  const resultado = await coleccion
    .orderBy('fechaRegistro', 'desc')
    .get();

  return resultado.docs
    .map(documento => ({
      id: documento.id,
      ...(documento.data() as FotoDocumento),
      thumbnailUrl:
        `${process.env.PUBLIC_API_URL}/api/fotos/${documento.id}/miniatura`
    }))
    .filter(foto => foto.estado === 'disponible');
}

export async function buscarFoto(id: string) {

  const documento = await coleccion.doc(id).get();

  if (!documento.exists) {
    throw new Error('Fotografía no encontrada.');
  }

  return {
    id: documento.id,
    ...documento.data()
  } as FotoDocumento & { id: string };
}

export async function borrarRegistroFoto(
  id: string
): Promise<void> {

  await coleccion.doc(id).delete();
}
