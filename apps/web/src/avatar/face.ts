// Recorte da cabeça e filtro de desenho, tudo no navegador.
// A foto original nunca sai do aparelho: só o PNG da cabeça já desenhada vai para o servidor.
import type { FaceDetector } from '@mediapipe/tasks-vision';

const BASE = import.meta.env.BASE_URL + 'mediapipe/';
let detector: Promise<FaceDetector> | null = null;

async function getDetector() {
  detector ??= (async () => {
    const { FilesetResolver, FaceDetector } = await import('@mediapipe/tasks-vision');
    const fileset = await FilesetResolver.forVisionTasks(BASE.replace(/\/$/, ''));
    return FaceDetector.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: BASE + 'blaze_face_short_range.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE',
      minDetectionConfidence: 0.5,
    });
  })();
  return detector;
}

export interface Crop {
  /** Centro e lado do quadrado, em pixels da imagem. */
  cx: number;
  cy: number;
  side: number;
}

export async function loadImage(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

/** Acha o rosto e devolve um quadrado que inclui cabelo e queixo. null se não achar. */
export async function detectHead(img: HTMLCanvasElement): Promise<{ crop: Crop; score: number } | null> {
  const d = await getDetector();
  const res = d.detect(img);
  const best = res.detections.sort((a, b) => (b.categories[0]?.score ?? 0) - (a.categories[0]?.score ?? 0))[0];
  const box = best?.boundingBox;
  if (!box) return null;
  const side = Math.max(box.width, box.height) * 1.75;
  return {
    crop: { cx: box.originX + box.width / 2, cy: box.originY + box.height / 2 - box.height * 0.18, side },
    score: best.categories[0]?.score ?? 0,
  };
}

export function centerCrop(img: HTMLCanvasElement): Crop {
  const side = Math.min(img.width, img.height) * 0.7;
  return { cx: img.width / 2, cy: img.height * 0.42, side };
}

/** Recorta e aplica o filtro de caricatura: cores reduzidas + contorno. Retorna PNG redondo 256×256. */
export function cartoonHead(img: HTMLCanvasElement, crop: Crop, size = 256): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = out.height = size;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  // suaviza: reduz e amplia (tira textura de pele e ruído)
  const small = document.createElement('canvas');
  small.width = small.height = Math.round(size / 2.5);
  const sctx = small.getContext('2d')!;
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(img, crop.cx - crop.side / 2, crop.cy - crop.side / 2, crop.side, crop.side, 0, 0, small.width, small.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = 'saturate(1.35) contrast(1.1)';
  ctx.drawImage(small, 0, 0, size, size);
  ctx.filter = 'none';

  const data = ctx.getImageData(0, 0, size, size);
  const px = data.data;
  // bordas (Sobel na luminância) antes de posterizar
  const lum = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  const edge = new Uint8Array(size * size);
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x;
      const gx = -lum[i - size - 1] - 2 * lum[i - 1] - lum[i + size - 1] + lum[i - size + 1] + 2 * lum[i + 1] + lum[i + size + 1];
      const gy = -lum[i - size - 1] - 2 * lum[i - size] - lum[i - size + 1] + lum[i + size - 1] + 2 * lum[i + size] + lum[i + size + 1];
      edge[i] = Math.hypot(gx, gy) > 70 ? 1 : 0;
    }
  // posteriza em 5 níveis por canal
  const levels = 5;
  const q = (v: number) => Math.round((v / 255) * (levels - 1)) * (255 / (levels - 1));
  const r = size / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const o = i * 4;
      if (edge[i]) {
        px[o] = px[o + 1] = px[o + 2] = 30;
      } else {
        px[o] = q(px[o]);
        px[o + 1] = q(px[o + 1]);
        px[o + 2] = q(px[o + 2]);
      }
      // máscara redonda com borda suave
      const d = Math.hypot(x - r + 0.5, y - r + 0.5);
      px[o + 3] = d > r - 1 ? 0 : d > r - 3 ? 160 : 255;
    }
  ctx.putImageData(data, 0, 0);
  // contorno externo
  ctx.beginPath();
  ctx.arc(r, r, r - 3, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#1e1e1e';
  ctx.stroke();
  return out;
}

export function toBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('PNG'))), 'image/png'));
}

/** Foto do prato para a IA: JPEG pequeno em base64 (sem EXIF, sem localização). */
export async function dishPhotoBase64(file: Blob): Promise<{ data: string; mime: string }> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const scale = Math.min(1, 768 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const url = c.toDataURL('image/jpeg', 0.72);
  return { data: url.split(',')[1], mime: 'image/jpeg' };
}
