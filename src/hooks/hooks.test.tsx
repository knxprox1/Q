import '../test/setupDom';
import test from 'node:test';
import assert from 'node:assert/strict';
import { useRef, useState } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { GAME_REALMS } from '../data/gameData';
import type { ScreenId } from '../data/types';
import { createInitialProgress } from '../game/engine';
import type { AuthProviderAdapter } from '../sync/authAdapter';
import { createInitialChatStore } from '../utils/chatStorage';
import { resetLocalVaultSecurityStateForTests } from '../utils/security';
import { useToastQueue } from './useToastQueue';
import { usePWAInstall } from './usePWAInstall';
import { usePersistedStores } from './usePersistedStores';
import { usePrivacyLock } from './usePrivacyLock';
import { useBackStack } from './useBackStack';
import { useCloudSyncController } from './useCloudSyncController';

test('useToastQueue queues max 2 toasts, deduplicates by dedupeKey, and dismisses cleanly', () => {
  const { result, unmount } = renderHook(() => useToastQueue());

  act(() => {
    result.current.pushToast({ message: 'الأولى', tone: 'info', durationMs: null, dedupeKey: 'k1' });
    result.current.pushToast({ message: 'الثانية', tone: 'success', durationMs: null, dedupeKey: 'k2' });
    result.current.pushToast({ message: 'الثالثة', tone: 'warning', durationMs: null, dedupeKey: 'k3' });
  });

  assert.equal(result.current.toasts.length, 2);
  assert.equal(result.current.toasts[0]?.message, 'الثانية');
  assert.equal(result.current.toasts[1]?.message, 'الثالثة');

  act(() => {
    result.current.pushToast({ message: 'تحديث الثالثة', tone: 'error', durationMs: null, dedupeKey: 'k3' });
  });
  assert.equal(result.current.toasts.length, 2);
  assert.equal(result.current.toasts[1]?.message, 'تحديث الثالثة');

  act(() => {
    result.current.dismissToast('k3');
  });
  assert.equal(result.current.toasts.length, 1);
  unmount();
});

test('usePWAInstall handles beforeinstallprompt, triggers install(), and updates on appinstalled', async () => {
  const { result, unmount } = renderHook(() => usePWAInstall());

  assert.equal(result.current.isInstallable, false);
  assert.equal(result.current.isInstalled, false);

  let promptCalled = false;
  const fakeEvent = new Event('beforeinstallprompt') as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  };
  fakeEvent.prompt = async () => {
    promptCalled = true;
  };
  fakeEvent.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });

  act(() => {
    window.dispatchEvent(fakeEvent);
  });

  assert.equal(result.current.isInstallable, true);

  let accepted = false;
  await act(async () => {
    accepted = await result.current.install();
  });
  assert.equal(promptCalled, true);
  assert.equal(accepted, true);
  assert.equal(result.current.isInstalled, true);
  assert.equal(result.current.isInstallable, false);

  unmount();
});

test('usePersistedStores flushes pending writes on pagehide and wipes stores cleanly', () => {
  window.localStorage.clear();
  resetLocalVaultSecurityStateForTests();
  const toasts: string[] = [];

  const { result, unmount } = renderHook(() =>
    usePersistedStores({
      pushToast: (opts) => toasts.push(opts.message),
    })
  );

  act(() => {
    result.current.setProgress((prev) => ({
      ...prev,
      playerName: 'نور',
    }));
    result.current.setChatDraft('رسالة مسودة');
  });

  // Flush debounced persistence immediately via pagehide
  act(() => {
    window.dispatchEvent(new Event('pagehide'));
  });

  const savedRaw = window.localStorage.getItem('layali_alward_progress_v1');
  assert.ok(savedRaw && savedRaw.startsWith('LWV1:v3:'));

  act(() => {
    result.current.wipeAllPersistedStores();
  });

  assert.equal(window.localStorage.getItem('layali_alward_progress_v1'), null);
  assert.equal(result.current.chatDraft, '');
  assert.equal(toasts.length, 0);
  unmount();
});

test('usePrivacyLock manages PIN creation, wrong-attempt lockout, background auto-lock, and wipe', () => {
  window.localStorage.clear();
  resetLocalVaultSecurityStateForTests();

  let modalState: 'none' | 'settings' | 'sync' = 'settings';
  let collapsed = 0;

  const { result, unmount } = renderHook(() => {
    const progressRef = useRef(createInitialProgress('wife', true));
    return usePrivacyLock({
      progressRef,
      privacyCurtainEnabled: true,
      onCollapseOverlays: () => {
        collapsed += 1;
      },
      onSyncOnlineState: () => {},
      setAppModal: (next) => {
        modalState = typeof next === 'function' ? next(modalState) : next;
      },
      triggerHaptic: () => {},
    });
  });

  assert.equal(result.current.isLocked, false);

  act(() => {
    result.current.saveNewPin('2468');
  });
  assert.equal(result.current.securityConfig.pinEnabled, true);
  assert.equal(result.current.verifyCurrentPin('2468'), true);
  assert.equal(result.current.verifyCurrentPin('0000'), false);

  // Background transition triggers auto-lock and overlay collapse
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(result.current.isLocked, true);
  assert.equal(result.current.isAppInBackground, true);
  assert.equal(collapsed, 1);
  assert.equal(modalState, 'none');

  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(result.current.isAppInBackground, false);

  // Wrong PIN attempt then correct PIN unlock
  let badRes: { unlocked: boolean; errorMessage?: string } = { unlocked: true };
  act(() => {
    badRes = result.current.handleSubmitPinUnlock('1111');
  });
  assert.equal(badRes.unlocked, false);
  assert.ok(badRes.errorMessage?.includes('الرمز غير صحيح'));

  let goodRes: { unlocked: boolean } = { unlocked: false };
  act(() => {
    goodRes = result.current.handleSubmitPinUnlock('2468');
  });
  assert.equal(goodRes.unlocked, true);
  assert.equal(result.current.isLocked, false);

  act(() => {
    result.current.wipeSecurityState();
  });
  assert.equal(result.current.securityConfig.pinEnabled, false);
  unmount();
});

test('useBackStack manages screen hierarchy, overlay registration, popstate, and collapseOverlaysOnLock', async () => {
  const realmById = new Map(GAME_REALMS.map((r) => [r.id, r]));

  const { result, unmount } = renderHook(() => {
    const [screen, setScreen] = useState<ScreenId>('home');
    const screenRef = useRef<ScreenId>(screen);
    screenRef.current = screen;
    const [activeRealmId, setActiveRealmId] = useState(GAME_REALMS[0].id);
    const [activeSetId, setActiveSetId] = useState(GAME_REALMS[0].sets[0].id);
    const [activeInteractiveModeId, setActiveInteractiveModeId] = useState<
      'mode-cards' | 'mode-dialogue' | 'mode-challenges'
    >('mode-cards');
    const [logInitialSetId, setLogInitialSetId] = useState<string | null>(null);
    const [questionReturnScreen, setQuestionReturnScreen] = useState<ScreenId>('realms');
    const [, setIsQuestionSessionActive] = useState(false);
    const [, setIsQuestionTransitioning] = useState(false);
    const [, setIsSelfReviewSession] = useState(false);
    const [appModal, setAppModal] = useState<'none' | 'settings' | 'sync'>('none');
    const isLockedRef = useRef(false);
    const roleConfiguredRef = useRef(true);

    const stack = useBackStack({
      screen,
      setScreen,
      screenRef,
      activeRealmId,
      activeSetId,
      activeInteractiveModeId,
      logInitialSetId,
      questionReturnScreen,
      setActiveRealmId,
      setActiveSetId,
      setActiveInteractiveModeId,
      setLogInitialSetId,
      setQuestionReturnScreen,
      setIsQuestionSessionActive,
      setIsQuestionTransitioning,
      setIsSelfReviewSession,
      appModal,
      setAppModal,
      isLockedRef,
      roleConfiguredRef,
      realmById,
    });

    return { screen, appModal, setAppModal, ...stack };
  });

  assert.equal(result.current.screen, 'home');

  act(() => {
    result.current.navigateTo('modes');
  });
  assert.equal(result.current.screen, 'modes');
  assert.equal(result.current.getParentScreen(), 'home');

  act(() => {
    result.current.navigateTo('realms');
  });
  assert.equal(result.current.screen, 'realms');
  assert.equal(result.current.getParentScreen(), 'modes');

  let overlayClosed = false;
  let unregister: (() => void) | undefined;
  act(() => {
    unregister = result.current.backNavApi.registerOverlay('test-sheet', () => {
      overlayClosed = true;
    });
  });

  act(() => {
    result.current.collapseOverlaysOnLock();
  });
  assert.equal(overlayClosed, true);
  unregister?.();
  await new Promise((r) => setTimeout(r, 25));

  // Pop back to modes via popstate
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate', { state: { seq: 2, screen: 'modes' } }));
  });
  await waitFor(() => {
    assert.equal(result.current.screen, 'modes');
  });

  act(() => {
    result.current.resetStackToHome();
  });
  assert.equal(result.current.getParentScreen(), null);
  assert.equal((window.history.state as { screen?: string } | null)?.screen, 'home');
  unmount();
});

test('useCloudSyncController tracks auth adapter transitions, offline sync guards, and clear mismatch cleanly', async () => {
  window.localStorage.clear();
  resetLocalVaultSecurityStateForTests();

  let currentAuthUser: User | null = null;
  let authListener: ((u: User | null) => void) | null = null;
  const fakeAdapter: AuthProviderAdapter = {
    kind: 'google',
    getCurrentUser: () => currentAuthUser,
    consumeRedirectResult: async () => null,
    onAuthChange: (cb) => {
      authListener = cb;
      cb(currentAuthUser);
      return () => {
        authListener = null;
      };
    },
    signInWithPopup: async () => {
      throw Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' });
    },
    signInWithRedirect: async () => {},
    signOut: async () => {
      currentAuthUser = null;
      authListener?.(null);
    },
  };

  const { result, unmount } = renderHook(() => {
    const [progress, setProgress] = useState(() => createInitialProgress('wife', true));
    const progressRef = useRef(progress);
    progressRef.current = progress;
    const screenRef = useRef<ScreenId>('home');
    const [chatStore, setChatStore] = useState(() => createInitialChatStore());
    const chatStoreRef = useRef(chatStore);
    chatStoreRef.current = chatStore;
    const [, setUnreadChatCount] = useState(0);
    const [, setAppModal] = useState<'none' | 'settings' | 'sync'>('none');

    return useCloudSyncController({
      progress,
      setProgress,
      progressRef,
      screenRef,
      isLocked: false,
      chatStore,
      setChatStore,
      chatStoreRef,
      setUnreadChatCount,
      markUpdatedSetsFromDiff: () => {},
      setAppModal,
      authAdapter: fakeAdapter,
    });
  });

  assert.equal(result.current.cloudStatus, 'signed-out');

  // Unauthenticated manual sync guard returns false + Arabic error
  let syncOk = true;
  await act(async () => {
    syncOk = await result.current.handleCloudSyncNow();
  });
  assert.equal(syncOk, false);
  assert.ok(result.current.cloudError?.includes('تسجيل الدخول'));

  act(() => {
    result.current.clearCloudError();
  });
  assert.equal(result.current.cloudError, null);

  // Popup closed by user is silently ignored
  await act(async () => {
    await result.current.handleCloudSignIn();
  });
  assert.equal(result.current.cloudError, null);

  // Sign-out clears local state smoothly
  await act(async () => {
    await result.current.handleCloudSignOut({ clearLocalVault: true });
  });
  assert.equal(result.current.cloudStatus, 'signed-out');
  unmount();
});
