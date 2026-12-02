import { installDomTestEnv } from './domTestEnv';

const g = globalThis as typeof globalThis & { __LAYALI_DOM_INSTALLED__?: boolean };
if (!g.__LAYALI_DOM_INSTALLED__) {
  installDomTestEnv();
  g.__LAYALI_DOM_INSTALLED__ = true;
}
