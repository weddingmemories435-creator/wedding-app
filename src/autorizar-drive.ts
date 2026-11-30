
import 'dotenv/config';

import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { google } from 'googleapis';

const PORT = 3001;
const REDIRECT_URI = `http://localhost:${PORT}/oauth2callback`;

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  throw new Error('Faltan GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET en .env');
}

const oauth2Client = new google.auth.OAuth2(
  clientId,
  clientSecret,
  REDIRECT_URI
);

const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

async function guardarEnEnv(clave: string, valor: string) {
  const envPath = '.env';
  let contenido = '';

  try {
    contenido = await readFile(envPath, 'utf8');
  } catch {
    // Si no existe, se creará.
  }

  const expresion = new RegExp(`^${clave}=.*$`, 'm');
  const nuevaLinea = `${clave}=${valor}`;

  if (expresion.test(contenido)) {
    contenido = contenido.replace(expresion, nuevaLinea);
  } else {
    contenido += `${contenido.endsWith('\n') || !contenido ? '' : '\n'}${nuevaLinea}\n`;
  }

  await writeFile(envPath, contenido, 'utf8');
}

async function crearOCargarCarpeta(refreshToken: string) {
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  const drive = google.drive({
    version: 'v3',
    auth: oauth2Client
  });

  const respuesta = await drive.files.list({
    q: "name = 'Wedding_Memories' and mimeType = 'application/vnd.google-apps.folder' and trashed = false",
    fields: 'files(id, name)',
    pageSize: 10
  });

  let folderId = respuesta.data.files?.[0]?.id;

  if (!folderId) {
    const carpeta = await drive.files.create({
      requestBody: {
        name: 'Wedding_Memories',
        mimeType: 'application/vnd.google-apps.folder'
      },
      fields: 'id, name'
    });

    folderId = carpeta.data.id ?? undefined;
  }

  if (!folderId) {
    throw new Error('No se pudo obtener el ID de la carpeta.');
  }

  await guardarEnEnv('GOOGLE_REFRESH_TOKEN', refreshToken);
  await guardarEnEnv('GOOGLE_DRIVE_FOLDER_ID', folderId);

  console.log('\n¡Autorización completada!');
  console.log('Carpeta Wedding_Memories creada o encontrada.');
  console.log('Refresh token y carpeta guardados en .env.');
}

const servidor = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);

    if (url.pathname !== '/oauth2callback') {
      res.writeHead(404);
      res.end('Ruta no encontrada.');
      return;
    }

    const error = url.searchParams.get('error');
    const code = url.searchParams.get('code');

    if (error || !code) {
      res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h2>Autorización cancelada o código no recibido.</h2>');
      servidor.close();
      return;
    }

    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.refresh_token) {
      throw new Error(
        'Google no devolvió refresh_token. Revocá el acceso de la aplicación y volvé a autorizar con consentimiento.'
      );
    }

    await crearOCargarCarpeta(tokens.refresh_token);

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
      <h2>¡Wedding Memories autorizado!</h2>
      <p>La carpeta de Google Drive está lista.</p>
      <p>Ya podés cerrar esta ventana y volver a la terminal.</p>
    `);

    servidor.close();
  } catch (error) {
    console.error('Error durante la autorización:', error);

    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h2>Error durante la autorización. Revisá la terminal.</h2>');

    servidor.close();
  }
});

servidor.listen(PORT, () => {
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES
  });

  console.log('\nAbrí esta dirección en tu navegador:\n');
  console.log(url);
  console.log('\nEsperando autorización de Google...');
});
