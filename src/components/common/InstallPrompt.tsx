import { useEffect, useState } from 'react';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { Button } from '../ui/button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    const handleInstalled = () => {
      setDismissed(true);
    };
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (dismissed || isStandalone()) return null;

  const dismiss = () => {
    setDismissed(true);
  };

  const install = async () => {
    if (!installEvent) {
      setShowInstallHelp(true);
      return;
    }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    setInstallEvent(null);
    if (choice.outcome === 'accepted') dismiss();
  };

  return (
    <aside className="fixed inset-x-3 bottom-20 z-50 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[360px]" aria-label="Install AIM Z6 app">
      <div className="overflow-hidden rounded-2xl border border-[#D1C3B5] bg-[#FBF8F5] shadow-[0_14px_38px_rgba(48,42,39,0.2)]">
        <div className="flex items-start gap-3 border-b border-[#D1C3B5]/70 bg-[#EEE5DA] px-4 py-3">
          <span className="flex rounded-full h-10 w-10 shrink-0 items-center justify-center bg-[#314F6A] text-[#F6C582]">
            <img src="/favicon.svg" alt="AIM Z6" className="h-10 w-10" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-serif text-base font-semibold text-[#7E655D]">Keep AIM Z6 close</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#6E655F]">Install the Supply portal for quick, app-like access.</p>
          </div>
          <button type="button" onClick={dismiss} className="rounded-full p-1 text-[#7E655D] hover:bg-white/70" aria-label="Dismiss install prompt">
            <X className="h-4 w-4" />
          </button>
        </div>
        {showInstallHelp ? (
          <div className="space-y-2 px-4 py-3 text-xs leading-relaxed text-[#584640]">
            {isIos() ? (
              <p>On iPhone or iPad, tap <Share2 className="mx-0.5 inline h-3.5 w-3.5" /> Share, then choose <span className="font-semibold">Add to Home Screen</span>.</p>
            ) : (
              <p>Open your browser menu and choose <span className="font-semibold">Install app</span> or <span className="font-semibold">Add to Home Screen</span>. If the option is missing, use the app over HTTPS or localhost.</p>
            )}
            <Button type="button" variant="outline" size="sm" onClick={dismiss}>Got it</Button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2 px-4 py-3">
            <Button type="button" variant="ghost" size="sm" onClick={dismiss}>Not now</Button>
            <Button type="button" size="sm" onClick={install}><Download className="h-3.5 w-3.5" />Install app</Button>
          </div>
        )}
      </div>
    </aside>
  );
}
