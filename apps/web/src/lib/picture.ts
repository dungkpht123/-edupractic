const MAX_SIDE = 1280;
const MAX_BYTES = 150 * 1024;

/** A photo made small enough to be kept inside a text, as a WebP data URL. A browser that cannot make WebP gives JPEG, and the API converts it. Fails when the browser cannot read the file. */
export async function shrinkPicture(file: Blob): Promise<string> {
  const source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  let side = Math.min(MAX_SIDE, Math.max(source.width, source.height));
  for (;;) {
    const scale = side / Math.max(source.width, source.height);
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.55]) {
      const webp = canvas.toDataURL('image/webp', quality);
      const url = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality);
      if (url.length * 0.75 <= MAX_BYTES || side < 200) {
        source.close();
        return url;
      }
    }
    side = Math.round(side * 0.75);
  }
}
