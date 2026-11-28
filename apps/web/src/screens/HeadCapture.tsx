import { useEffect, useRef, useState } from 'react';
import { cartoonHead, centerCrop, detectHead, loadImage, toBlob, type Crop } from '../avatar/face';
import { Btn } from '../components/ui';

/** Selfie → recorte automático do rosto (MediaPipe) → filtro de desenho. Com ajuste manual se o recorte falhar. */
export function HeadCapture({ headUrl, onDone }: { headUrl: string | null; onDone: (url: string | null, blob: Blob | null) => void }) {
  const [img, setImg] = useState<HTMLCanvasElement | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [auto, setAuto] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const c = await loadImage(file);
      setImg(c);
      const found = await detectHead(c).catch(() => null);
      setAuto(!!found);
      setCrop(found?.crop ?? centerCrop(c));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!img || !crop || !preview.current) return;
    const out = cartoonHead(img, crop, 256);
    const ctx = preview.current.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(out, 0, 0);
  }, [img, crop]);

  const use = async () => {
    if (!img || !crop) return;
    const blob = await toBlob(cartoonHead(img, crop, 256));
    onDone(URL.createObjectURL(blob), blob);
    setImg(null);
  };

  const nudge = (k: 'cx' | 'cy', d: number) => crop && setCrop({ ...crop, [k]: crop[k] + d * crop.side * 0.06 });
  const zoom = (f: number) => crop && setCrop({ ...crop, side: crop.side * f });

  return (
    <div className="card flex flex-col items-center gap-3 p-4">
      <input ref={input} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {img ? (
        <>
          <canvas ref={preview} width={256} height={256} className="h-40 w-40" />
          <p className="text-center text-xs text-mute">
            {auto ? 'Achamos seu rosto. Ajuste se quiser.' : 'Não achamos o rosto. Ajuste o recorte com os botões.'} A foto original não sai do celular.
          </p>
          <div className="grid grid-cols-3 gap-2 text-lg">
            <Btn variant="soft" onClick={() => zoom(1.1)} aria-label="Afastar">−</Btn>
            <Btn variant="soft" onClick={() => nudge('cy', -1)} aria-label="Subir">↑</Btn>
            <Btn variant="soft" onClick={() => zoom(0.9)} aria-label="Aproximar">+</Btn>
            <Btn variant="soft" onClick={() => nudge('cx', -1)} aria-label="Esquerda">←</Btn>
            <Btn variant="soft" onClick={() => nudge('cy', 1)} aria-label="Descer">↓</Btn>
            <Btn variant="soft" onClick={() => nudge('cx', 1)} aria-label="Direita">→</Btn>
          </div>
          <div className="flex w-full gap-2">
            <Btn variant="soft" className="flex-1" onClick={() => input.current?.click()}>Outra foto</Btn>
            <Btn className="flex-1" onClick={use}>Usar</Btn>
          </div>
        </>
      ) : (
        <>
          {headUrl ? <img src={headUrl} alt="Sua cabeça desenhada" className="h-28 w-28" /> : <div className="grid h-28 w-28 place-items-center rounded-full bg-bg2 text-4xl">🤳</div>}
          <Btn onClick={() => input.current?.click()} disabled={busy}>
            {busy ? 'Procurando o rosto…' : headUrl ? 'Tirar outra selfie' : 'Tirar selfie'}
          </Btn>
          {headUrl ? (
            <Btn variant="ghost" onClick={() => onDone(null, null)}>Usar o mascote Grão</Btn>
          ) : (
            <p className="text-center text-xs text-mute">Sem selfie? Tudo bem: o mascote Grão fica no lugar.</p>
          )}
        </>
      )}
    </div>
  );
}
