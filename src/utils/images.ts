import { supabase } from '../integrations/supabase/client';
import { UserError } from './errors';

export type Bucket = 'product-images' | 'profile-images';
export const imageUrl = (bucket: Bucket, path: string) => supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;

/** Re-encodes the photo in the browser: smaller files, and location data inside the photo is dropped. */
async function shrink(file: File, max = 1400): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new UserError('Use a JPG, PNG or WebP photo.');
  if (file.size > 20 * 1024 * 1024) throw new UserError('That photo is over 20 MB. Choose a smaller one.');
  const bitmap = await createImageBitmap(file).catch(() => { throw new UserError('That photo couldn’t be opened. Try another one.'); });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.84));
  if (!blob) throw new UserError('That photo couldn’t be processed. Try another one.');
  return blob;
}

export async function uploadImage(bucket: Bucket, userId: string, file: File): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(bucket).upload(path, await shrink(file), { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return path;
}
/** Best effort: a leftover file is harmless, so a failure here never blocks the person. */
export async function removeImages(bucket: Bucket, paths: string[]) {
  if (paths.length) await supabase.storage.from(bucket).remove(paths).catch(() => undefined);
}
