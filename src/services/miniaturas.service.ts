import sharp from 'sharp';

export async function generarMiniatura(
  archivoOriginal: string
): Promise<Buffer> {

  return sharp(archivoOriginal)
    .rotate()
    .resize({
      width: 800,
      height: 800,
      fit: 'inside',
      withoutEnlargement: true
    })
    .jpeg({
      quality: 78,
      mozjpeg: true
    })
    .toBuffer();
}
