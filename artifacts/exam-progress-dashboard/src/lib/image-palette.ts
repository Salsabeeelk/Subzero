export function applyImagePalette(src: string | undefined): () => void {
  const root = document.documentElement;
  const clear = () => {
    root.classList.remove('image-palette');
    root.style.removeProperty('--image-hue');
    root.style.removeProperty('--image-saturation');
  };
  if (!src) { clear(); return clear; }
  let cancelled = false;
  const image = new Image();
  image.onload = () => {
    if (cancelled) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(image, 0, 0, 48, 48);
      const pixels = ctx.getImageData(0, 0, 48, 48).data;
      const bins = Array.from({ length: 24 }, () => ({ weight: 0, saturation: 0 }));
      for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b] = [pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255];
        const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
        if (delta < 0.06 || max < 0.15 || min > 0.85) continue;
        const hue = ((max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4) * 60 + 360) % 360;
        const bin = bins[Math.floor(hue / 15)];
        bin.weight += delta;
        bin.saturation += delta * (delta / max);
      }
      const index = bins.reduce((best, bin, i) => bin.weight > bins[best].weight ? i : best, 0);
      const saturation = bins[index].weight ? Math.min(30, bins[index].saturation / bins[index].weight * 100) : 0;
      root.style.setProperty('--image-hue', String(index * 15 + 7));
      root.style.setProperty('--image-saturation', `${saturation}%`);
      root.classList.add('image-palette');
    } catch { clear(); }
  };
  image.onerror = clear;
  image.src = src;
  return () => { cancelled = true; clear(); };
}
