interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export class PwaInstallState {
  deferredPrompt = $state<BeforeInstallPromptEvent | null>(null);
  isInstalled = $state<boolean>(false);
  isIOS = $state<boolean>(false);
  showIOSGuide = $state<boolean>(false);

  isInstallable = $derived(this.deferredPrompt !== null);

  constructor() {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    this.isInstalled = standalone;

    const ua = window.navigator.userAgent.toLowerCase();
    this.isIOS = /iphone|ipad|ipod/.test(ua);

    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e as BeforeInstallPromptEvent;
    });

    window.addEventListener('appinstalled', () => {
      this.isInstalled = true;
      this.deferredPrompt = null;
    });
  }

  async install(): Promise<boolean> {
    if (!this.deferredPrompt) return false;
    await this.deferredPrompt.prompt();
    const { outcome } = await this.deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      this.isInstalled = true;
      this.deferredPrompt = null;
      return true;
    }
    return false;
  }

  openIOSGuide(): void {
    this.showIOSGuide = true;
  }

  closeIOSGuide(): void {
    this.showIOSGuide = false;
  }
}

export const pwaInstall = new PwaInstallState();
