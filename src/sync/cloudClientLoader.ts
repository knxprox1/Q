let cloudSyncModulePromise: Promise<typeof import('./cloudSync')> | null = null;
let authAdapterModulePromise: Promise<typeof import('./authAdapter')> | null = null;

export function loadCloudSyncModule(): Promise<typeof import('./cloudSync')> {
  if (!cloudSyncModulePromise) {
    cloudSyncModulePromise = import('./cloudSync').catch((err) => {
      cloudSyncModulePromise = null;
      throw err;
    });
  }
  return cloudSyncModulePromise;
}

export function loadAuthAdapterModule(): Promise<typeof import('./authAdapter')> {
  if (!authAdapterModulePromise) {
    authAdapterModulePromise = import('./authAdapter').catch((err) => {
      authAdapterModulePromise = null;
      throw err;
    });
  }
  return authAdapterModulePromise;
}
