import { auth } from '@/lib/firebase';

const MB = 1024 * 1024;
export const MAX_VIDEO_MB = 60;

/** Reduce la foto en el navegador (lado mayor 1400 px) para que el menú cargue rápido. */
async function reducirFoto(file: File): Promise<File> {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) throw new Error('No se pudo abrir esa foto. Prueba con una en JPG o PNG.');
  const esc = Math.min(1, 1400 / Math.max(img.width, img.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(img.width * esc));
  lienzo.height = Math.max(1, Math.round(img.height * esc));
  const g = lienzo.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, lienzo.width, lienzo.height);
  g.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.85));
  if (!blob) throw new Error('No se pudo preparar la foto.');
  return new File([blob], `${file.name.replace(/\.[^.]*$/, '')}.jpg`, { type: 'image/jpeg' });
}

/** Sube una foto o un video a media.club-basa.com y devuelve su dirección pública. */
export async function subirArchivo(file: File, tipo: 'foto' | 'video'): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Tu sesión se cerró. Vuelve a entrar.');
  if (tipo === 'video') {
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) throw new Error('El video debe ser MP4, MOV o WEBM.');
    if (file.size > MAX_VIDEO_MB * MB) throw new Error(`El video pesa ${Math.round(file.size / MB)} MB. El máximo es ${MAX_VIDEO_MB} MB.`);
  }
  const listo = tipo === 'foto' ? await reducirFoto(file) : file;
  const r = await fetch('/api/admin/r2-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify({ filename: listo.name, contentType: listo.type, folder: tipo === 'foto' ? 'products' : 'videos' }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'No se pudo subir el archivo.');
  const put = await fetch(j.uploadUrl, { method: 'PUT', headers: { 'Content-Type': listo.type }, body: listo }).catch(() => null);
  // El motivo exacto va en el mensaje para poder arreglarlo con una captura de pantalla.
  if (!put) throw new Error(`El ${tipo === 'foto' ? 'archivo de la foto' : 'video'} NO se subió: el navegador no pudo entregarlo al almacenamiento (internet o permiso CORS desde ${location.host}).`);
  if (!put.ok) {
    const codigo = (await put.text().catch(() => '')).match(/<Code>(\w+)<\/Code>/)?.[1] ?? '';
    throw new Error(`El archivo NO se subió: el almacenamiento respondió ${put.status} ${codigo}`.trim());
  }
  return j.publicUrl;
}
