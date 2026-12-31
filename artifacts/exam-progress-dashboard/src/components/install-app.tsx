import { useEffect, useState } from 'react';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let pending: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  pending = event as InstallEvent;
  notify();
});
window.addEventListener('appinstalled', () => { pending = null; notify(); });

export function InstallApp() {
  const [, refresh] = useState(0);
  const [message, setMessage] = useState('');
  const standalone = window.matchMedia('(display-mode: standalone)').matches;
  useEffect(() => {
    const update = () => refresh(n => n + 1);
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);
  async function install() {
    if (!pending) {
      setMessage('Chrome has not offered installation yet. Open this site in Chrome, use it briefly, then return here. Check the browser menu for Install app.');
      return;
    }
    const event = pending;
    pending = null;
    notify();
    try {
      await event.prompt();
      const choice = await event.userChoice;
      setMessage(choice.outcome === 'accepted' ? 'Installation requested.' : 'Installation dismissed.');
    } catch { setMessage('Chrome could not start installation. Please try again from its menu.'); }
  }
  if (standalone) return null;
  return <div className="mt-5 border-t pt-5">
    <button type="button" className="rounded-xl border bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground focus-ring" onClick={install}>Install Subzero</button>
    {message && <p role="status" className="mt-2 text-xs text-muted-foreground">{message}</p>}
  </div>;
}
