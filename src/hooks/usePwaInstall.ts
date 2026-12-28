import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const PWA_DISMISSED_KEY = 'studiopilot_pwa_install_dismissed_v1';

// Capture beforeinstallprompt globally at module load so late-mounted modals
// (e.g. InstallAppModal) still have access to the browser's install prompt.
let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(ev: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    for (const listener of promptListeners) {
      listener(sharedDeferredPrompt);
    }
  });

  window.addEventListener('appinstalled', () => {
    sharedDeferredPrompt = null;
    for (const listener of promptListeners) {
      listener(null);
    }
  });
}

export interface PwaInstallState {
  canInstall: boolean;
  isInstalled: boolean;
  isDismissed: boolean;
  isIosSafari: boolean;
  promptInstall: () => Promise<boolean>;
  dismissPrompt: () => void;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function detectIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

export function usePwaInstall(): PwaInstallState {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => sharedDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandalone);
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(PWA_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isIosSafari] = useState<boolean>(detectIosSafari);

  useEffect(() => {
    const onPromptChange = (ev: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(ev);
    };
    promptListeners.add(onPromptChange);
    setDeferredPrompt(sharedDeferredPrompt);

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mq = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true);
    };

    window.addEventListener('appinstalled', handleInstalled);
    mq.addEventListener('change', handleDisplayChange);

    return () => {
      promptListeners.delete(onPromptChange);
      window.removeEventListener('appinstalled', handleInstalled);
      mq.removeEventListener('change', handleDisplayChange);
    };
  }, []);

  const dismissPrompt = () => {
    setIsDismissed(true);
    try {
      window.localStorage.setItem(PWA_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  const promptInstall = async (): Promise<boolean> => {
    const target = deferredPrompt ?? sharedDeferredPrompt;
    if (!target) return false;
    await target.prompt();
    const { outcome } = await target.userChoice;
    sharedDeferredPrompt = null;
    setDeferredPrompt(null);
    if (outcome === 'accepted') {
      setIsInstalled(true);
      try {
        window.localStorage.removeItem(PWA_DISMISSED_KEY);
      } catch {
        // ignore
      }
      return true;
    }
    dismissPrompt();
    return false;
  };

  return {
    canInstall: Boolean(deferredPrompt ?? sharedDeferredPrompt) && !isInstalled,
    isInstalled,
    isDismissed,
    isIosSafari,
    promptInstall,
    dismissPrompt,
  };
}
