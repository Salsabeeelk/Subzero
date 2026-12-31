import { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';

type WallpaperImage = { src: string; x: number; y: number; zoom: number };
export type Wallpaper = WallpaperImage & { portrait?: WallpaperImage };
export const WALLPAPER_KEY = 'focusmark-wallpaper-v1';

const stockWallpaper = (): Wallpaper => ({
  src: `${import.meta.env.BASE_URL}spider-landscape.jpg`, x: 50, y: 50, zoom: 1,
  portrait: { src: `${import.meta.env.BASE_URL}spider-portrait.png`, x: 50, y: 50, zoom: 1 },
});

function isWallpaperImage(value: unknown): value is WallpaperImage {
  if (!value || typeof value !== 'object') return false;
  const image = value as Partial<WallpaperImage>;
  const stock = stockWallpaper();
  return typeof image.src === 'string' && (image.src.startsWith('data:image/jpeg;base64,') ||
    image.src === stock.src || image.src === stock.portrait?.src) &&
    Number.isFinite(image.x) && Number.isFinite(image.y) && Number.isFinite(image.zoom);
}

export function loadWallpaper(): Wallpaper | null {
  try {
    const raw = JSON.parse(localStorage.getItem(WALLPAPER_KEY) ?? 'null');
    const portrait = raw?.portrait;
    return isWallpaperImage(raw) && (!portrait || isWallpaperImage(portrait)) ? { ...raw, portrait } : null;
  } catch { return null; }
}

async function prepareImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error('Choose a JPEG, PNG or WebP image under 12 MB.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing is unavailable.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let quality = 0.82;
    let image = canvas.toDataURL('image/jpeg', quality);
    while (image.length > 650_000 && quality > 0.5) {
      quality -= 0.08;
      image = canvas.toDataURL('image/jpeg', quality);
    }
    while (image.length > 650_000 && canvas.width > 320 && canvas.height > 320) {
      const smaller = document.createElement('canvas');
      smaller.width = Math.round(canvas.width * 0.75);
      smaller.height = Math.round(canvas.height * 0.75);
      smaller.getContext('2d')?.drawImage(canvas, 0, 0, smaller.width, smaller.height);
      canvas.width = smaller.width;
      canvas.height = smaller.height;
      context.drawImage(smaller, 0, 0);
      image = canvas.toDataURL('image/jpeg', quality);
    }
    if (image.length > 650_000) throw new Error('This image could not be compressed enough.');
    return image;
  } finally { bitmap.close(); }
}

export function WallpaperSettings({ value, onSave }: {
  value: Wallpaper | null;
  onSave: (value: Wallpaper | null) => boolean;
}) {
  const [draft, setDraft] = useState<Wallpaper | null>(value);
  const [mode, setMode] = useState<'landscape' | 'portrait'>('landscape');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const image = mode === 'portrait' ? draft?.portrait ?? draft : draft;
  const update = (next: WallpaperImage) => {
    setDraft((old) => mode === 'portrait'
      ? { ...(old ?? next), portrait: next }
      : { ...next, portrait: old?.portrait });
    setMessage('');
  };
  return (
    <div className="grid gap-4">
      <div>
        <h3 className="font-serif text-xl font-semibold">Wallpaper and colour</h3>
        <p className="mt-1 text-xs text-muted-foreground">Add a landscape and an optional portrait image. Drag the preview to position it and adjust the zoom. Colours are sampled from the wallpaper.</p>
      </div>
      <div className="grid gap-2">
        <span className="text-xs font-semibold">Stock wallpaper</span>
        <button type="button" className="focus-ring card-surface flex items-center gap-3 rounded-xl p-2 text-left"
          onClick={() => { setDraft(stockWallpaper()); setError(''); setMessage('Spider-Man preview selected. Apply wallpaper to save.'); }}>
          <img src={`${import.meta.env.BASE_URL}spider-landscape.jpg`} alt="" className="h-12 w-20 rounded-lg object-cover" />
          <img src={`${import.meta.env.BASE_URL}spider-portrait.png`} alt="" className="h-12 w-7 rounded-lg object-cover" />
          <span className="text-sm font-semibold">Spider-Man</span>
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Wallpaper orientation">
        {(['landscape', 'portrait'] as const).map((item) => (
          <button key={item} type="button" aria-pressed={mode === item} onClick={() => { setMode(item); setMessage(''); }}
            className={`chapter-start focus-ring justify-center ${mode === item ? 'ring-1 ring-primary' : ''}`}>
            {item === 'landscape' ? 'Landscape' : 'Portrait'}
          </button>
        ))}
      </div>
      {image && (
        <>
          <div className={`mx-auto w-full overflow-hidden rounded-xl border bg-muted ${mode === 'portrait' ? 'max-w-[170px] aspect-[9/16]' : 'aspect-video'}`}>
            <div className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX, y: e.clientY, startX: image.x, startY: image.y };
              }}
              onPointerMove={(e) => {
                if (!drag.current) return;
                const bounds = e.currentTarget.getBoundingClientRect();
                const clamp = (n: number) => Math.max(0, Math.min(100, n));
                update({ ...image, x: clamp(drag.current.startX - (e.clientX - drag.current.x) / bounds.width * 100),
                  y: clamp(drag.current.startY - (e.clientY - drag.current.y) / bounds.height * 100) });
              }}
              onPointerUp={() => { drag.current = null; }}
              onPointerCancel={() => { drag.current = null; }}>
              <img draggable={false} src={image.src} alt={`${mode} crop preview`} className="pointer-events-none h-full w-full object-cover"
                style={{ objectPosition: `${image.x}% ${image.y}%`, transform: `scale(${image.zoom})`, transformOrigin: `${image.x}% ${image.y}%` }} />
            </div>
          </div>
          <p className="text-center text-xs text-muted-foreground">Drag to position</p>
          <label className="grid gap-1 text-xs font-medium">Zoom
            <input type="range" min={1} max={3} step={0.05} value={image.zoom}
              onChange={(e) => update({ ...image, zoom: Number(e.target.value) })} />
          </label>
          {mode === 'portrait' && draft?.portrait && (
            <button type="button" className="text-xs text-muted-foreground underline" onClick={() => {
              setDraft({ ...draft, portrait: undefined }); setMessage('');
            }}>Use landscape image for portrait</button>
          )}
        </>
      )}
      <button type="button" className="chapter-start focus-ring" disabled={loading} onClick={() => fileInput.current?.click()}>
        <ImagePlus size={16} /> {loading ? 'Preparing image…' : `Choose ${mode} image`}
      </button>
      <input ref={fileInput} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setLoading(true); setError(''); setMessage('');
        try { update({ src: await prepareImage(file), x: 50, y: 50, zoom: 1 }); }
        catch (err) { setError(err instanceof Error ? err.message : 'Could not open image.'); }
        finally { setLoading(false); }
      }} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="chapter-start focus-ring" disabled={!draft || loading} onClick={() => {
          if (onSave(draft)) { setMessage('Wallpaper saved.'); setError(''); }
          else setError('Device storage is full.');
        }}>Apply wallpaper</button>
        <button type="button" className="chapter-start focus-ring" disabled={!draft} onClick={() => {
          if (onSave(null)) { setDraft(null); setMessage('Wallpaper removed.'); setError(''); }
        }}>Remove</button>
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {message && <p role="status" className="text-xs text-primary">{message}</p>}
    </div>
  );
}

