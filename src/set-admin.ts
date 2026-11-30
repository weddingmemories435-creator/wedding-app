import 'dotenv/config';

import { adminAuth } from './config/firebase.config.js';

async function asignarAdministrador() {

  const email = process.argv[2];

  if (!email) {
    throw new Error('Indicá el correo del administrador.');
  }

  const usuario = await adminAuth.getUserByEmail(email);

  await adminAuth.setCustomUserClaims(usuario.uid, {
    admin: true
  });

  console.log(`Permiso de administrador asignado a ${email}`);
}

asignarAdministrador().catch(error => {
  console.error(error);
  process.exit(1);
});
