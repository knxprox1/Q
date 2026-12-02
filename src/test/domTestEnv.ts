import { JSDOM } from 'jsdom';

export interface DomTestHarness {
  dom: JSDOM;
  resetStorage: () => void;
  teardown: () => void;
}

export function installDomTestEnv(
  url = 'https://ais-pre-u232kpawp7rjwef3k6shah-77991727428.europe-west2.run.app/'
): DomTestHarness {
  const dom = new JSDOM(
    '<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',
    {
      url,
      pretendToBeVisual: true,
    }
  );

  const { window: win } = dom;

  const setGlobal = (key: string, value: unknown) => {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  };

  setGlobal('window', win);
  setGlobal('document', win.document);
  setGlobal('HTMLElement', win.HTMLElement);
  setGlobal('HTMLInputElement', win.HTMLInputElement);
  setGlobal('HTMLTextAreaElement', win.HTMLTextAreaElement);
  setGlobal('HTMLButtonElement', win.HTMLButtonElement);
  setGlobal('Element', win.Element);
  setGlobal('Node', win.Node);
  setGlobal('Event', win.Event);
  setGlobal('CustomEvent', win.CustomEvent);
  setGlobal('KeyboardEvent', win.KeyboardEvent);
  setGlobal('MouseEvent', win.MouseEvent);
  setGlobal('StorageEvent', win.StorageEvent);
  setGlobal('PopStateEvent', win.PopStateEvent);
  setGlobal('HashChangeEvent', win.HashChangeEvent);
  setGlobal('File', win.File);
  setGlobal('Blob', win.Blob);
  setGlobal('FileReader', win.FileReader);
  setGlobal('getComputedStyle', win.getComputedStyle.bind(win));
  setGlobal('localStorage', win.localStorage);
  setGlobal('sessionStorage', win.sessionStorage);
  setGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
    setTimeout(() => cb(Date.now()), 0)
  );
  setGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));

  if (typeof globalThis.navigator !== 'undefined' && typeof globalThis.navigator.onLine !== 'boolean') {
    try {
      Object.defineProperty(globalThis.navigator, 'onLine', {
        configurable: true,
        get: () => win.navigator.onLine,
      });
    } catch {
      // Fallback if navigator descriptor is non-configurable
    }
  }

  if (typeof win.Element.prototype.scrollIntoView !== 'function') {
    win.Element.prototype.scrollIntoView = () => {};
  }
  if (typeof win.Element.prototype.scrollTo !== 'function') {
    win.Element.prototype.scrollTo = () => {};
  }

  if (typeof win.matchMedia !== 'function') {
    win.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof win.matchMedia;
  }

  if (typeof win.URL.createObjectURL !== 'function') {
    win.URL.createObjectURL = () => 'blob:mock-layali-backup';
    win.URL.revokeObjectURL = () => {};
  }
  if (typeof globalThis.URL.createObjectURL !== 'function') {
    globalThis.URL.createObjectURL = win.URL.createObjectURL;
    globalThis.URL.revokeObjectURL = win.URL.revokeObjectURL;
  }

  if (typeof globalThis.ResizeObserver === 'undefined') {
    setGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  }

  return {
    dom,
    resetStorage: () => {
      win.localStorage.clear();
      win.sessionStorage.clear();
    },
    teardown: () => {
      win.close();
    },
  };
}
