export const randomId = (bytes = 8) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** "Chrome on Windows": enough for people to recognise their own device. */
export function deviceName(ua = navigator.userAgent) {
  const app = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /coc_coc/i.test(ua) ? 'Coc Coc' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Another browser';
  const os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'another device';
  return `${app} on ${os}`;
}

/** Crops a picture to a 256px square, so avatars stay small and load fast. */
export async function squarePhoto(file: File) {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
  return canvas.toDataURL('image/jpeg', 0.86);
}

const BARS = 160;
/** Measures how long a music file is and how loud it gets, for drawing its cover and disc. */
export async function analyse(file: File) {
  const ctx = new OfflineAudioContext(1, 1, 22050);
  const audio = await ctx.decodeAudioData(await file.arrayBuffer());
  const ch = audio.getChannelData(0);
  const step = Math.max(1, Math.floor(ch.length / BARS));
  const peaks = Array.from({ length: BARS }, (_, i) => {
    let sum = 0;
    let n = 0;
    for (let k = i * step; k < Math.min(ch.length, (i + 1) * step); k += 7) {
      sum += ch[k] * ch[k];
      n++;
    }
    return Math.sqrt(sum / (n || 1));
  });
  const top = Math.max(...peaks) || 1;
  return { duration: audio.duration, peaks: peaks.map((p) => +(p / top).toFixed(3)) };
}
