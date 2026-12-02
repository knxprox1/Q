import '../test/setupDom';
import test from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { GAME_MODES, GAME_REALMS } from '../data/gameData';
import type { EveningThreadRecommendation } from '../data/interactiveModes';
import { createSampleRealms } from '../test/fixtures';
import {
  createInitialProgress,
  getQuestionReactionKey,
  getRealmProgress,
  getSetProgress,
  recordCardDraw,
} from '../game/engine';

const SAMPLE_REALMS = createSampleRealms();
import { createInitialCloudSyncState } from '../utils/cloudCrypto';
import { resetLocalVaultSecurityStateForTests } from '../utils/security';
import { RoseModalShell } from './SharedUI';
import { RoleOnboardingScreen } from './RoleOnboardingScreen';
import { ProfileSettingsModal } from './profile/ProfileSettingsModal';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { PinSetupModal, PrivacyLockScreen } from './PrivacyLockOverlay';
import { ChatRoomScreen } from './ChatRoomScreen';
import { InteractiveModeScreen } from './InteractiveModeScreen';
import { QuestionScreen } from './QuestionScreen';
import { CompletionScreen } from './CompletionScreen';
import { RealmsScreen } from './RealmsScreen';
import { PartnerConnectionBadge } from './PartnerConnectionBadge';
import { PartnerSyncModal } from './PartnerSyncModal';
import { RealmLevelSheetModal } from './realms/RealmsModals';
import { ModesScreen } from './ModesScreen';
import { MagazineScreen } from './MagazineScreen';
import { LogScreen } from './LogScreen';
import { ProfileScreen } from './ProfileScreen';
import App from '../App';

test.afterEach(() => {
  cleanup();
  window.localStorage.clear();
  resetLocalVaultSecurityStateForTests();
});

test('RoseModalShell enforces dialog ARIA semantics, traps Tab focus, and restores focus on close', async () => {
  function ModalTestHarness() {
    const [open, setOpen] = useState(false);
    return (
      <div>
        <button type="button" onClick={() => setOpen(true)}>
          فتح النافذة
        </button>
        <RoseModalShell
          isOpen={open}
          onClose={() => setOpen(false)}
          ariaLabel="نافذة اختبار"
          motionEnabled={false}
        >
          <div>
            <button type="button">زر أول</button>
            <button type="button" onClick={() => setOpen(false)}>
              إغلاق
            </button>
          </div>
        </RoseModalShell>
      </div>
    );
  }

  render(<ModalTestHarness />);
  const triggerBtn = screen.getByRole('button', { name: 'فتح النافذة' });
  triggerBtn.focus();
  assert.ok(document.activeElement === triggerBtn);

  fireEvent.click(triggerBtn);
  const dialog = screen.getByRole('dialog', { name: 'نافذة اختبار' });
  assert.equal(dialog.getAttribute('aria-modal'), 'true');

  const firstBtn = screen.getByRole('button', { name: 'زر أول' });
  const closeBtn = screen.getByRole('button', { name: 'إغلاق' });

  await waitFor(() => {
    assert.ok(document.activeElement === firstBtn);
  });

  // Shift+Tab from first wraps to last
  fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
  assert.ok(document.activeElement === closeBtn);

  // Tab from last wraps back to first
  fireEvent.keyDown(window, { key: 'Tab', shiftKey: false });
  assert.ok(document.activeElement === firstBtn);

  // Closing restores focus back to triggerBtn
  fireEvent.click(closeBtn);
  await waitFor(() => {
    assert.equal(screen.queryByRole('dialog'), null);
    assert.ok(document.activeElement === triggerBtn);
  });
});

test('RoleOnboardingScreen selects role, customizes name, and requires two-step confirmation', () => {
  let confirmedRole: string | null = null;
  let confirmedName: string | null = null;
  let privacyOpened = false;

  render(
    <RoleOnboardingScreen
      motionEnabled={false}
      onOpenPrivacyPolicy={() => {
        privacyOpened = true;
      }}
      onConfirmRole={(role, name) => {
        confirmedRole = role;
        confirmedName = name;
      }}
    />
  );

  const submitDisabled = screen.getByRole('button', { name: /يُرجى تحديد النسخة أولاً/ });
  assert.equal((submitDisabled as HTMLButtonElement).disabled, true);

  fireEvent.click(screen.getByRole('radio', { name: /نسخة الزوجة/ }));
  const nameInput = screen.getByLabelText(/الاسم الظاهر/);
  fireEvent.change(nameInput, { target: { value: 'سارة' } });

  fireEvent.click(screen.getByRole('button', { name: /اعتماد نسخة الزوجة والمتابعة/ }));
  const finalConfirm = screen.getByRole('button', { name: 'تأكيد الاعتماد النهائي' });
  fireEvent.click(finalConfirm);

  assert.equal(confirmedRole, 'wife');
  assert.equal(confirmedName, 'سارة');

  fireEvent.click(screen.getByRole('button', { name: /سياسة الخصوصية/ }));
  assert.equal(privacyOpened, true);
});

test('ProfileSettingsModal enforces 4MB backup file size guard before reading file.text() and handles toggles', async () => {
  const settings = createInitialProgress('wife', true).settings;
  let toggledKey = '';

  render(
    <ProfileSettingsModal
      isOpen={true}
      isPinModalOpen={false}
      isHusband={false}
      roleLabel="نسخة الزوجة"
      targetRoleLabel="نسخة الزوج"
      targetSwitchRole="husband"
      hasNativeNearby={false}
      effectiveStatus="offline"
      settings={settings}
      pinEnabled={false}
      lockOnBackground={true}
      motionEnabled={false}
      onClose={() => {}}
      onToggleSetting={(key) => {
        toggledKey = key;
      }}
      onOpenPinSetup={() => {}}
      onToggleLockOnBackground={() => {}}
      onLockNow={() => {}}
      onResetAllProgress={() => {}}
      onExportBackup={async () => ({ answeredCount: 0, chatMessagesCount: 0 })}
      onImportBackup={async () => ({ answeredCount: 0, chatMessagesCount: 0 })}
    />
  );

  const soundSwitch = screen.getByRole('switch', { name: /المؤثرات الصوتية/ });
  fireEvent.click(soundSwitch);
  assert.equal(toggledKey, 'soundEnabled');

  fireEvent.click(screen.getByRole('tab', { name: 'النسخ والبيانات' }));

  // Export passphrase confirmation mismatch check
  fireEvent.click(screen.getByRole('button', { name: 'تصدير نسخة' }));
  fireEvent.change(screen.getByPlaceholderText(/كلمة مرور لحماية الملف/), {
    target: { value: 'secret12' },
  });
  fireEvent.change(screen.getByPlaceholderText('تأكيد كلمة المرور'), {
    target: { value: 'mismatch' },
  });
  assert.ok(screen.getByText(/كلمتا المرور غير متطابقتين بعد/));
  assert.equal(
    (screen.getByRole('button', { name: 'تشفير وتنزيل الملف' }) as HTMLButtonElement).disabled,
    true
  );

  fireEvent.click(screen.getByRole('button', { name: 'استعادة نسخة' }));
  const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
  assert.ok(fileInput);

  let textWasRead = false;
  const oversizedFile = new File(['x'], 'huge.layali.json', { type: 'application/json' });
  Object.defineProperty(oversizedFile, 'size', { value: 5 * 1024 * 1024 });
  oversizedFile.text = async () => {
    textWasRead = true;
    return '{}';
  };

  fireEvent.change(fileInput, { target: { files: [oversizedFile] } });

  const alert = screen.getByRole('alert');
  assert.ok(alert.textContent?.includes('يتجاوز الحد المسموح'));
  assert.equal(textWasRead, false);

  // Valid file triggers overwrite confirmation prompt before restoring
  const validFile = new File(['{"v":1}'], 'backup.layali.json', { type: 'application/json' });
  validFile.text = async () => '{"v":1}';
  fireEvent.change(fileInput, { target: { files: [validFile] } });
  await waitFor(() => {
    assert.ok(screen.getByText(/الملف: backup.layali.json/));
  });
  fireEvent.change(screen.getByPlaceholderText('كلمة مرور فك التشفير'), {
    target: { value: 'secret12' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'استعادة البيانات الآن' }));
  assert.ok(screen.getByRole('button', { name: 'تأكيد الاستعادة' }));
});

test('PinSetupModal & PrivacyLockScreen handle 4-digit PIN creation and lockout UI', async () => {
  let savedPin = '';
  render(
    <PinSetupModal
      isOpen={true}
      mode="create"
      role="wife"
      motionEnabled={false}
      verifyCurrentPin={() => true}
      onSaveNewPin={(pin) => {
        savedPin = pin;
      }}
      onDisablePin={() => {}}
      onClose={() => {}}
    />
  );

  fireEvent.click(screen.getByRole('button', { name: 'رقم ١' }));
  fireEvent.click(screen.getByRole('button', { name: 'رقم ٢' }));
  fireEvent.click(screen.getByRole('button', { name: 'رقم ٣' }));
  fireEvent.click(screen.getByRole('button', { name: 'رقم ٤' }));

  await waitFor(() => {
    assert.ok(screen.getByText('تأكيد الرمز الجديد'));
  });

  fireEvent.click(screen.getByRole('button', { name: 'رقم ١' }));
  fireEvent.click(screen.getByRole('button', { name: 'رقم ٢' }));
  fireEvent.click(screen.getByRole('button', { name: 'رقم ٣' }));
  fireEvent.click(screen.getByRole('button', { name: 'رقم ٤' }));

  await waitFor(() => {
    assert.equal(savedPin, '1234');
  });

  cleanup();

  let wiped = false;
  render(
    <PrivacyLockScreen
      role="wife"
      playerName="سارة"
      lockoutRemainingMs={15_000}
      motionEnabled={false}
      onSubmitPin={() => ({ unlocked: false })}
      onForgotPinWipeAll={() => {
        wiped = true;
      }}
    />
  );
  assert.ok(screen.getByRole('alert').textContent?.includes('ثانية'));
  fireEvent.click(screen.getByRole('button', { name: /نسيتِ الرمز الشخصي/ }));
  fireEvent.click(screen.getByRole('button', { name: 'مسح وفتح القفل' }));
  assert.equal(wiped, true);
});

test('QuestionScreen & CompletionScreen run question answer -> Qissasa -> advance and replay confirmation', async () => {
  const realm = SAMPLE_REALMS[0];
  const set = realm.sets[0];
  let confirmedQId = '';
  let confirmedOpts: string[] = [];

  render(
    <QuestionScreen
      realm={realm}
      set={set}
      savedAnswers={{}}
      initialQuestionIndex={0}
      onConfirmAnswer={(qId, opts) => {
        confirmedQId = qId;
        confirmedOpts = opts;
      }}
      onCompleteSet={() => {}}
      onExitRound={() => {}}
      onSelectSound={() => {}}
      onConfirmSound={() => {}}
      motionEnabled={false}
    />
  );

  // Initially cannot confirm without selection -> shows status notice
  fireEvent.click(screen.getByRole('button', { name: /اعتماد الإجابة/ }));
  assert.ok(screen.getByRole('status').textContent?.includes('اختاري'));

  // Select first option and confirm
  const firstOpt = set.questions[0].options[0];
  fireEvent.click(screen.getByRole('button', { name: new RegExp(firstOpt.label) }));
  fireEvent.click(screen.getByRole('button', { name: /اعتماد الإجابة/ }));

  assert.equal(confirmedQId, set.questions[0].id);
  assert.deepEqual(confirmedOpts, [firstOpt.id]);

  // Qissasa floating mini-window dialog appears over the question; advance to next question
  const qissasaDialog = await screen.findByRole('dialog', {
    name: 'القصاصة الفنية التفسيرية',
  });
  assert.equal(qissasaDialog.getAttribute('aria-modal'), 'true');
  const nextBtn = await screen.findByRole('button', { name: /السؤال التالي/ });
  fireEvent.click(nextBtn);
  await waitFor(() => {
    assert.equal(
      screen.queryByRole('dialog', { name: 'القصاصة الفنية التفسيرية' }),
      null
    );
    assert.ok(screen.getByText(set.questions[1].prompt));
  });

  cleanup();

  // CompletionScreen renders summary stats and replay confirmation
  let replayed = false;
  const progress = createInitialProgress('wife', true);
  render(
    <CompletionScreen
      realm={realm}
      set={set}
      setSummary={getSetProgress(progress, set)}
      realmSummary={getRealmProgress(progress, realm)}
      nextSetInRealm={realm.sets[1]}
      onReplaySet={() => {
        replayed = true;
      }}
      onViewInLog={() => {}}
      onStartNextSet={() => {}}
      onBackToRealms={() => {}}
      motionEnabled={false}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /إعادة المستوى/ }));
  fireEvent.click(screen.getByRole('button', { name: 'تأكيد الإعادة' }));
  assert.equal(replayed, true);
});

test('PartnerSyncModal & InteractiveModeScreen & PrivacyPolicyModal render dialogs and pairing prompts safely', async () => {
  const progress = createInitialProgress('husband', true);
  let acceptedId = '';

  render(
    <PartnerSyncModal
      isOpen={true}
      progress={progress}
      busState={{
        status: 'waiting-peer',
        transportKind: null,
        peerDeviceId: null,
        peerName: null,
        peerRole: null,
        lastAckAt: null,
        errorMessage: null,
      }}
      nearbyPeers={[]}
      pendingPairingRequest={{
        endpointId: 'ep-99',
        label: 'هاتف الزوجة',
        authDigits: '4821',
      }}
      cloudState={createInitialCloudSyncState()}
      cloudStatus="signed-out"
      isOnline={true}
      onStartNearbyDiscovery={async () => {}}
      onPairNearbyPeer={async () => {}}
      onAcceptPairing={async (id) => {
        acceptedId = id;
      }}
      onRejectPairing={async () => {}}
      onManualSyncNow={async () => false}
      onDisconnect={async () => {}}
      onCloudSignIn={async () => {}}
      onCloudSignOut={async () => {}}
      onCreateCloudVault={async () => {}}
      onJoinCloudVault={async () => {}}
      onCloudSyncNow={async () => false}
      onUnlinkCloudVault={async () => {}}
      onClose={() => {}}
      motionEnabled={false}
    />
  );

  assert.ok(screen.getByRole('alertdialog'));
  assert.ok(screen.getByText('4821'));
  fireEvent.click(screen.getByRole('button', { name: 'تأكيد الاقتران' }));
  await waitFor(() => {
    assert.equal(acceptedId, 'ep-99');
  });

  cleanup();

  const cardsMode = GAME_MODES.find((m) => m.id === 'mode-cards')!;
  render(
    <InteractiveModeScreen
      mode={cardsMode}
      progress={createInitialProgress('wife', true)}
      motionEnabled={false}
      onBack={() => {}}
      onRecordCardDraw={() => {}}
      onToggleFavoriteCard={() => {}}
      onMarkTopicDiscussed={() => {}}
      onToggleFavoriteTopic={() => {}}
      onCompleteChallenge={() => {}}
      onCompleteSession={() => {}}
      onDiscussInChat={() => {}}
    />
  );
  await waitFor(() => {
    assert.ok(screen.getByText(cardsMode.title));
  });

  cleanup();

  render(<PrivacyPolicyModal isOpen={true} onClose={() => {}} motionEnabled={false} />);
  assert.ok(screen.getByRole('dialog', { name: 'سياسة الخصوصية والتشفير' }));
});

test('ChatRoomScreen sends message cleanly', () => {
  const progress = createInitialProgress('wife', true);
  const sent: string[] = [];

  render(
    <ChatRoomScreen
      progress={progress}
      messages={[]}
      nearbyStatus="idle"
      nearbyPeerName={null}
      cloudStatus="unlinked"
      isCloudLinked={false}
      isOnline={true}
      motionEnabled={false}
      onSendMessage={(txt) => sent.push(txt)}
      onClearChat={async () => 'cleared-local'}
      onOpenSyncModal={() => {}}
    />
  );

  const composer = screen.getByPlaceholderText(/اكتبي همسة أو رسالة/);
  fireEvent.change(composer, { target: { value: 'مساء الورد' } });
  fireEvent.click(screen.getByRole('button', { name: 'إرسال الرسالة' }));
  assert.deepEqual(sent, ['مساء الورد']);
});

test('End-to-End <App /> flow: role onboarding -> Home -> Modes -> Profile -> Log navigation', async () => {
  render(<App />);

  fireEvent.click(await screen.findByRole('radio', { name: /نسخة الزوجة/ }));
  fireEvent.click(screen.getByRole('button', { name: /اعتماد نسخة الزوجة والمتابعة/ }));
  fireEvent.click(screen.getByRole('button', { name: 'تأكيد الاعتماد النهائي' }));

  await waitFor(() => {
    assert.ok(screen.getByLabelText('الشاشة الرئيسية'));
  });

  const startBtn = screen.getByRole('button', { name: /ابدئي|استكشفي|الأنماط|استكمال/ });
  fireEvent.click(startBtn);

  await waitFor(() => {
    assert.ok(screen.getByLabelText('أنماط اللعبة'));
  });

  const profileTab = screen.getByRole('button', { name: /الملف|حسابي|الإعدادات/ });
  fireEvent.click(profileTab);

  await waitFor(() => {
    assert.ok(screen.getByLabelText(/ملف|الملف/));
  });

  // Clear BottomNavDock 220ms rapid-tap guard before switching to Log tab
  await new Promise((r) => setTimeout(r, 240));
  const logTab = screen.getByRole('button', { name: /السجل/ });
  fireEvent.click(logTab);

  await waitFor(() => {
    assert.ok(screen.getByText(GAME_REALMS[0].title));
  });
});

test('ChatRoomScreen guards unsent draft when tapping quick whisper', () => {
  const progress = createInitialProgress('husband', true);
  let draftValue = 'مسودة خاصة';

  const { rerender } = render(
    <ChatRoomScreen
      progress={progress}
      messages={[]}
      nearbyStatus="idle"
      nearbyPeerName={null}
      cloudStatus="unlinked"
      isCloudLinked={false}
      isOnline={true}
      draftValue={draftValue}
      onDraftChange={(next) => {
        draftValue = next;
      }}
      contextWhispers={['همسة اختبار سريعة']}
      motionEnabled={false}
      onSendMessage={() => {}}
      onClearChat={async () => 'cleared-local'}
      onOpenSyncModal={() => {}}
    />
  );

  fireEvent.click(screen.getByRole('button', { name: /همسة اختبار سريعة/ }));
  assert.ok(screen.getByText(/توجد مسودة حالية في صندوق الكتابة/));

  fireEvent.click(screen.getByRole('button', { name: 'إضافة للنص' }));
  rerender(
    <ChatRoomScreen
      progress={progress}
      messages={[]}
      nearbyStatus="idle"
      nearbyPeerName={null}
      cloudStatus="unlinked"
      isCloudLinked={false}
      isOnline={true}
      draftValue={draftValue}
      onDraftChange={(next) => {
        draftValue = next;
      }}
      contextWhispers={['همسة اختبار سريعة']}
      motionEnabled={false}
      onSendMessage={() => {}}
      onClearChat={async () => 'cleared-local'}
      onOpenSyncModal={() => {}}
    />
  );
  assert.equal(draftValue, 'مسودة خاصة همسة اختبار سريعة');
});

test('InteractiveModeScreen supports 0-action session confirm guard and card Prev/Shuffle controls', async () => {
  const cardsMode = GAME_MODES.find((m) => m.id === 'mode-cards')!;
  let completedSessions = 0;

  render(
    <InteractiveModeScreen
      mode={cardsMode}
      progress={createInitialProgress('wife', true)}
      motionEnabled={false}
      onBack={() => {}}
      onRecordCardDraw={() => {}}
      onToggleFavoriteCard={() => {}}
      onMarkTopicDiscussed={() => {}}
      onToggleFavoriteTopic={() => {}}
      onCompleteChallenge={() => {}}
      onCompleteSession={() => {
        completedSessions += 1;
      }}
      onDiscussInChat={() => {}}
    />
  );

  await waitFor(() => {
    assert.ok(screen.getByRole('button', { name: 'البطاقة السابقة' }));
  });

  // Tapping توثيق جولة with 0 session actions asks for confirmation first
  fireEvent.click(screen.getByRole('button', { name: /توثيق جولة/ }));
  const confirmBtn = screen.getByRole('button', { name: 'توثيق جولة سريعة' });
  fireEvent.click(confirmBtn);
  assert.equal(completedSessions, 1);
});

test('RealmLevelSheetModal supports 1-tap resume on in-progress set and secondary options trigger', () => {
  const realm = SAMPLE_REALMS[0];
  const set = realm.sets[0];
  const progress = createInitialProgress('wife', true);
  progress.answersBySet[set.id] = {
    [set.questions[0].id]: [set.questions[0].options[0].id],
  };

  let resumedSetId = '';
  let optionsOpenedSetId = '';

  render(
    <RealmLevelSheetModal
      isOpen={true}
      onClose={() => {}}
      activeRealm={realm}
      viewProgress={progress}
      isHusband={false}
      updatedSetIds={[]}
      motionEnabled={false}
      runLocked={(fn) => fn()}
      onSelectLevel={(_r, sId) => {
        resumedSetId = sId;
      }}
      onOpenEmptyPartnerSet={() => {}}
      onOpenCompletedSet={() => {}}
      onOpenInProgressSet={(notice) => {
        optionsOpenedSetId = notice.set.id;
      }}
    />
  );

  // Secondary options trigger opens in-progress modal
  fireEvent.click(screen.getByRole('button', { name: `خيارات ${set.title}` }));
  assert.equal(optionsOpenedSetId, set.id);

  // Primary row button resumes directly in 1 tap
  const primaryResumeBtn = screen
    .getAllByRole('button', { name: new RegExp(set.title) })
    .find((btn) => !btn.getAttribute('aria-label')?.startsWith('خيارات '));
  assert.ok(primaryResumeBtn);
  fireEvent.click(primaryResumeBtn);
  assert.equal(resumedSetId, set.id);
});

test('LogScreen search filters realms cleanly', async () => {
  const progress = createInitialProgress('wife', true);
  const firstRealm = SAMPLE_REALMS[0];
  const secondRealm = SAMPLE_REALMS[1];
  progress.answersBySet[firstRealm.sets[0].id] = {
    [firstRealm.sets[0].questions[0].id]: [firstRealm.sets[0].questions[0].options[0].id],
  };

  render(
    <LogScreen
      realms={SAMPLE_REALMS}
      modes={GAME_MODES}
      progress={progress}
      onResetSet={() => {}}
      motionEnabled={false}
    />
  );

  const searchInput = screen.getByRole('searchbox', { name: 'بحث في سجل الأسئلة' });
  fireEvent.change(searchInput, { target: { value: secondRealm.title } });

  await waitFor(() => {
    assert.ok(screen.getByText(secondRealm.title));
  });
});

test('ProfileScreen renders D3 realm progression curve and understanding cluster/boldness charts', () => {
  const progress = createInitialProgress('wife', true);
  const firstRealm = SAMPLE_REALMS[0];
  const secondRealm = SAMPLE_REALMS[1];
  const firstSet = firstRealm.sets[0];
  const firstQ = firstSet.questions[0];

  progress.answersBySet[firstSet.id] = {
    [firstQ.id]: [firstQ.options[0].id],
  };
  progress.questionReactions = {
    [getQuestionReactionKey(firstSet.id, firstQ.id)]: {
      reaction: 'close-to-heart',
      updatedAt: 1000,
    },
  };

  render(
    <ProfileScreen
      modes={GAME_MODES}
      realms={SAMPLE_REALMS}
      progress={progress}
      pinEnabled={false}
      lockOnBackground={true}
      isSettingsOpen={false}
      onOpenSettings={() => {}}
      onCloseSettings={() => {}}
      onUpdateName={() => {}}
      onToggleSetting={() => {}}
      onOpenPinSetup={() => {}}
      onToggleLockOnBackground={() => {}}
      onLockNow={() => {}}
      onResetAllProgress={() => {}}
      motionEnabled={false}
    />
  );

  // D3 chart region and curve SVG are present
  assert.ok(
    screen.getByRole('region', { name: 'رسوم تطور التفاهم والتقدم عبر العوالم' })
  );
  assert.ok(screen.getByRole('img', { name: /رسم بياني لمنحنى التقدّم عبر/ }));
  assert.ok(screen.getByText(new RegExp(firstRealm.title)));
  assert.ok(screen.getByText(/قريب للقلب/));

  // Stepper advances inspected realm to secondRealm
  fireEvent.click(screen.getByRole('button', { name: 'العالم التالي في الرسم البياني' }));
  assert.ok(screen.getByText(new RegExp(secondRealm.title)));

  // Switch chart breakdown tab from clusters to 5 pulses
  fireEvent.click(screen.getByRole('tab', { name: 'النبضات الخمس' }));
  assert.ok(screen.getByRole('tabpanel', { name: 'تدرّج الجرأة' }));
  assert.ok(screen.getByText('إذابة الكوابح'));
});

test('Husband Prediction Challenge: predicts partner pick -> Qissasa alignment comparison -> direct reveal bypass', async () => {
  const realm = SAMPLE_REALMS[0];
  const set = realm.sets[0];
  const q1 = set.questions[0];
  const q2 = set.questions[1];
  const partnerAnswers = {
    [q1.id]: [q1.options[0].id],
    [q2.id]: [q2.options[1].id],
  };

  const savedPredictions: Record<string, string[]> = {};
  function PredictionHarness() {
    const [partnerPredictions, setPartnerPredictions] = useState<
      Record<string, { guessedOptionIds: string[]; updatedAt: number }>
    >({});
    return (
      <QuestionScreen
        realm={realm}
        set={set}
        savedAnswers={partnerAnswers}
        initialQuestionIndex={0}
        partnerView={{
          partnerName: 'مريم',
          partnerAnswers,
          partnerPredictions,
          onSetPartnerPrediction: (questionId, guessedOptionIds) => {
            savedPredictions[questionId] = guessedOptionIds;
            const key = getQuestionReactionKey(set.id, questionId);
            setPartnerPredictions((prev) => ({
              ...prev,
              [key]: { guessedOptionIds, updatedAt: Date.now() },
            }));
          },
        }}
        onConfirmAnswer={() => {}}
        onCompleteSet={() => {}}
        onExitRound={() => {}}
        onSelectSound={() => {}}
        onConfirmSound={() => {}}
        motionEnabled={false}
      />
    );
  }
  render(<PredictionHarness />);

  // Prediction challenge prompt is active initially on Q1
  assert.ok(screen.getAllByText(/تحدي التوقّع/).length >= 1);
  assert.ok(screen.getAllByText(/خمّن اختيار مريم/).length >= 1);

  // Guess exact matching option and reveal
  fireEvent.click(screen.getByRole('button', { name: new RegExp(q1.options[0].label) }));
  fireEvent.click(screen.getByRole('button', { name: /تثبيت التوقّع وكشف اختيارها/ }));

  assert.deepEqual(savedPredictions[q1.id], [q1.options[0].id]);

  // Qissasa opens with exact match alignment label
  await waitFor(() => {
    assert.ok(screen.getAllByText(/تطابق تام/).length >= 1);
  });

  // Advance to Q2 and verify 1-tap direct reveal bypass works without saving a prediction
  fireEvent.click(screen.getByRole('button', { name: /السؤال التالي/ }));
  await waitFor(() => {
    assert.ok(screen.getByText(q2.prompt));
  });
  fireEvent.click(screen.getByRole('button', { name: /كشف مباشر/ }));
  await waitFor(() => {
    assert.ok(screen.getAllByText(/اختيار مريم/).length >= 1);
  });
  assert.equal(savedPredictions[q2.id], undefined);
});

test('Item 4 UI: InteractiveModeScreen & CompletionScreen render Evening Thread bridge and unique card progress', async () => {
  const cardsMode = GAME_MODES.find((m) => m.id === 'mode-cards')!;
  let progress = createInitialProgress('wife', true);
  progress = recordCardDraw(progress, 'card-g-1', 100);
  progress = recordCardDraw(progress, 'card-g-1', 110);

  const thread: EveningThreadRecommendation = {
    id: 'thread-dialogue-topic-1',
    modeId: 'mode-dialogue',
    itemId: 'topic-1',
    title: 'محور مقترح للأمسية',
    badge: 'حوار · دفء',
    reason: 'خيط مترابط مع تفاعلكما.',
    accentHex: '#9C1A52',
  };
  let openedThreadId: string | null = null;

  render(
    <InteractiveModeScreen
      mode={cardsMode}
      progress={progress}
      eveningThread={thread}
      onOpenEveningThread={(t) => {
        openedThreadId = t.id;
      }}
      motionEnabled={false}
      onBack={() => {}}
      onRecordCardDraw={() => {}}
      onToggleFavoriteCard={() => {}}
      onMarkTopicDiscussed={() => {}}
      onToggleFavoriteTopic={() => {}}
      onCompleteChallenge={() => {}}
      onCompleteSession={() => {}}
      onDiscussInChat={() => {}}
    />
  );

  await waitFor(() => {
    assert.ok(screen.getByText(/١ من ٣٠ مسحوبة/));
  });
  assert.ok(screen.getByText('محور مقترح للأمسية'));
  fireEvent.click(screen.getByRole('button', { name: /انتقال الآن/ }));
  assert.equal(openedThreadId, thread.id);

  cleanup();

  const realm = SAMPLE_REALMS[0];
  const set = realm.sets[0];
  let completionThreadOpened = false;
  render(
    <CompletionScreen
      realm={realm}
      set={set}
      setSummary={getSetProgress(progress, set)}
      realmSummary={getRealmProgress(progress, realm)}
      nextSetInRealm={realm.sets[1]}
      predictionStats={{ total: 3, exact: 2, partial: 1, discovery: 0 }}
      eveningThread={thread}
      onOpenEveningThread={() => {
        completionThreadOpened = true;
      }}
      onReplaySet={() => {}}
      onViewInLog={() => {}}
      onStartNextSet={() => {}}
      onBackToRealms={() => {}}
      motionEnabled={false}
    />
  );

  assert.ok(screen.getByText(/مقياس القرب في هذا العالم/));
  assert.ok(screen.getByText(/٢ تطابق · ١ تقارب · ٠ اكتشاف/));
  fireEvent.click(screen.getByRole('button', { name: /انتقال الآن/ }));
  assert.equal(completionThreadOpened, true);
});

test('ChatRoomScreen attaches image and file, rejects dangerous files, and renders media messages', async () => {
  const progress = createInitialProgress('wife', true);
  const sentPayloads: Array<{ text: string; kind?: string }> = [];
  const sampleImgB64 = Buffer.from('img-binary').toString('base64');
  const sampleAudioB64 = Buffer.from('audio-binary').toString('base64');
  const samplePdfB64 = Buffer.from('%PDF-1.4').toString('base64');

  render(
    <ChatRoomScreen
      progress={progress}
      messages={[
        {
          id: 'msg_media_img_1',
          senderRole: 'husband',
          senderName: 'كريم',
          senderDeviceId: 'dev_h',
          text: '📷 صورة: sunset.png',
          media: {
            kind: 'image',
            name: 'sunset.png',
            mimeType: 'image/png',
            sizeBytes: 120,
            dataUrl: `data:image/png;base64,${sampleImgB64}`,
          },
          createdAt: Date.now() - 2000,
          deliveredVia: 'cloud',
          pendingNearbyAck: false,
          pendingCloudUpload: false,
        },
        {
          id: 'msg_media_aud_1',
          senderRole: 'wife',
          senderName: 'سارة',
          senderDeviceId: 'dev_w',
          text: '🎤 رسالة صوتية (٠٠:١٥)',
          media: {
            kind: 'audio',
            name: 'voice.webm',
            mimeType: 'audio/webm',
            sizeBytes: 220,
            durationSec: 15,
            dataUrl: `data:audio/webm;base64,${sampleAudioB64}`,
          },
          createdAt: Date.now() - 1000,
          deliveredVia: 'cloud',
          pendingNearbyAck: false,
          pendingCloudUpload: false,
        },
        {
          id: 'msg_media_file_1',
          senderRole: 'husband',
          senderName: 'كريم',
          senderDeviceId: 'dev_h',
          text: '📎 ملف: notes.pdf',
          media: {
            kind: 'file',
            name: 'notes.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 340,
            dataUrl: `data:application/pdf;base64,${samplePdfB64}`,
          },
          createdAt: Date.now(),
          deliveredVia: 'cloud',
          pendingNearbyAck: false,
          pendingCloudUpload: false,
        },
      ]}
      nearbyStatus="idle"
      nearbyPeerName={null}
      cloudStatus="synced"
      isCloudLinked={true}
      isOnline={true}
      motionEnabled={false}
      onSendMessage={(txt, opts) =>
        sentPayloads.push({ text: txt, kind: opts?.media?.kind })
      }
      onClearChat={async () => 'cleared-local'}
      onOpenSyncModal={() => {}}
    />
  );

  // Verify existing media bubbles render cleanly
  assert.ok(screen.getByRole('button', { name: 'عرض الصورة sunset.png بالحجم الكامل' }));
  assert.ok(screen.getByRole('button', { name: 'تشغيل الرسالة الصوتية' }));
  assert.ok(screen.getByRole('button', { name: 'تنزيل الملف notes.pdf' }));

  // Verify dangerous file is rejected in UI alert
  const fileInput = screen.getByLabelText('اختيار ملف لإرساله') as HTMLInputElement;
  const badFile = new File(['<html></html>'], 'bad.html', { type: 'text/html' });
  fireEvent.change(fileInput, { target: { files: [badFile] } });
  await waitFor(() => {
    assert.ok(screen.getByRole('alert'));
  });

  // Verify safe PDF file attaches, previews, and sends with media payload
  const goodPdf = new File(['%PDF-1.4 test'], 'خطة.pdf', { type: 'application/pdf' });
  fireEvent.change(fileInput, { target: { files: [goodPdf] } });
  await waitFor(() => {
    assert.ok(screen.getByRole('note', { name: 'مرفق جاهز للإرسال' }));
  });
  fireEvent.click(screen.getByRole('button', { name: 'إرسال الرسالة' }));
  assert.equal(sentPayloads.length, 1);
  assert.equal(sentPayloads[0]?.kind, 'file');
});

test('PartnerConnectionBadge acts as an interactive carved button revealing status and opening sync', () => {
  let tapCount = 0;
  let syncOpenCount = 0;

  render(
    <PartnerConnectionBadge
      role="wife"
      status="connected"
      motionEnabled={false}
      onTapFeedback={() => {
        tapCount += 1;
      }}
      onOpenSync={() => {
        syncOpenCount += 1;
      }}
    />
  );

  const badgeBtn = screen.getByRole('button', { name: 'حالة الاتصال بـ الشريك: متصل' });
  fireEvent.click(badgeBtn);
  assert.equal(tapCount, 1);
  assert.equal(syncOpenCount, 0);

  const statusPillBtn = screen.getByRole('button', { name: /متصل.*الربط/ });
  fireEvent.click(statusPillBtn);
  assert.equal(tapCount, 2);
  assert.equal(syncOpenCount, 1);
});

test('QuestionScreen supports v15.0 Living Engine: Covenant card, Sensory Heat Slider, defer, and stage light', () => {
  const realm = SAMPLE_REALMS[0];
  const scaleIdx = realm.sets[0].questions.findIndex((q) => q.interactionKind === 'scale');
  assert.ok(scaleIdx >= 0);

  let dismissedCovenant = false;
  let deferredId = '';
  let confirmedOpts: string[] = [];

  render(
    <QuestionScreen
      realm={realm}
      set={realm.sets[0]}
      savedAnswers={{}}
      initialQuestionIndex={scaleIdx}
      showCovenantCard
      onDismissCovenant={() => {
        dismissedCovenant = true;
      }}
      onDeferQuestion={(qId) => {
        deferredId = qId;
      }}
      onConfirmAnswer={(_qId, opts) => {
        confirmedOpts = opts;
      }}
      onCompleteSet={() => {}}
      onExitRound={() => {}}
      onSelectSound={() => {}}
      onConfirmSound={() => {}}
      motionEnabled={false}
    />
  );

  const section = screen.getByRole('region', { name: 'تجربة الأسئلة' });
  assert.equal(section.getAttribute('data-stage-light'), 'pearl');

  // Non-blocking Warm Covenant Card can be dismissed cleanly
  assert.ok(screen.getByRole('region', { name: 'ميثاق الصدق والدفء' }));
  fireEvent.click(screen.getByRole('button', { name: /فهمت · لنبدأ/ }));
  assert.equal(dismissedCovenant, true);

  // gentleLeadIn and Sensory Heat Slider render cleanly
  const q = realm.sets[0].questions[scaleIdx];
  if (q.gentleLeadIn) {
    assert.ok(screen.getByText(q.gentleLeadIn));
  }
  assert.ok(screen.getByRole('radiogroup', { name: 'مقياس النبض الحسي' }));

  // Tap station 3 and verify expanded reading card reveals full label & confirms
  const radios = screen.getAllByRole('radio');
  assert.equal(radios.length, q.options.length);
  fireEvent.click(radios[2]);
  assert.equal(radios[2].getAttribute('aria-checked'), 'true');
  assert.ok(screen.getByText(q.options[2].label));

  // Defer button works cleanly
  fireEvent.click(screen.getByRole('button', { name: 'تأجيل النبضة لليلة أخرى' }));
  assert.equal(deferredId, q.id);
  assert.deepEqual(confirmedOpts, []);
});

test('QuestionScreen v15.0 enforces zero-banner stacking (covenant -> smart-anchor -> whisper) and Warm Detour', () => {
  const deepRealm = SAMPLE_REALMS[16]; // a17, readinessTier: 5, has primingWhisper
  let dismissedCovenant = false;
  let dismissedAnchorRealmId = '';
  let whisperSeenRealmId = '';
  let warmDetourTriggered = false;

  render(
    <QuestionScreen
      realm={deepRealm}
      set={deepRealm.sets[0]}
      savedAnswers={{}}
      initialQuestionIndex={0}
      showCovenantCard
      hasSafetyFoundation={false}
      seenWhisperRealmIds={[]}
      dismissedSmartAnchorRealmIds={[]}
      onDismissCovenant={() => {
        dismissedCovenant = true;
      }}
      onDismissSmartAnchor={(rId) => {
        dismissedAnchorRealmId = rId;
      }}
      onWhisperSeen={(rId) => {
        whisperSeenRealmId = rId;
      }}
      onWarmDetour={() => {
        warmDetourTriggered = true;
      }}
      onConfirmAnswer={() => {}}
      onCompleteSet={() => {}}
      onExitRound={() => {}}
      onSelectSound={() => {}}
      onConfirmSound={() => {}}
      motionEnabled={false}
    />
  );

  // Stage light switches to plum for readinessTier >= 5
  const section = screen.getByRole('region', { name: 'تجربة الأسئلة' });
  assert.equal(section.getAttribute('data-stage-light'), 'plum');

  // Zero-banner stacking: ONLY covenant is rendered first
  assert.ok(screen.getByRole('region', { name: 'ميثاق الصدق والدفء' }));
  assert.equal(screen.queryByRole('note', { name: 'مرساة الأمان' }), null);
  assert.equal(screen.queryByRole('note', { name: 'همسة تمهيدية للمحور' }), null);

  // Dismissing covenant reveals ONLY smart-anchor
  fireEvent.click(screen.getByRole('button', { name: /فهمت · لنبدأ/ }));
  assert.equal(dismissedCovenant, true);
  assert.ok(screen.getByRole('note', { name: 'مرساة الأمان' }));
  assert.equal(screen.queryByRole('note', { name: 'همسة تمهيدية للمحور' }), null);

  // Dismissing smart-anchor reveals ONLY priming whisper
  fireEvent.click(screen.getByRole('button', { name: /فهمت · أحفظ حدودي/ }));
  assert.equal(dismissedAnchorRealmId, deepRealm.id);
  assert.ok(screen.getByRole('note', { name: 'همسة تمهيدية للمحور' }));

  // Dismissing priming whisper records whisper seen
  fireEvent.click(screen.getByRole('button', { name: 'مستعدة' }));
  assert.equal(whisperSeenRealmId, deepRealm.id);
  assert.equal(screen.queryByRole('note', { name: 'همسة تمهيدية للمحور' }), null);

  // Warm Detour button invokes onWarmDetour
  fireEvent.click(screen.getByRole('button', { name: 'تغيير مسار لطيف' }));
  assert.equal(warmDetourTriggered, true);
});

test('QuestionScreen renders empty-pulse sanctuary cleanly without crashing when questions is []', () => {
  const emptyRealm = GAME_REALMS[0];
  const emptySet = { ...emptyRealm.sets[0], questions: [] };
  assert.equal(emptySet.questions.length, 0);

  let exited = false;
  render(
    <QuestionScreen
      realm={emptyRealm}
      set={emptySet}
      savedAnswers={{}}
      initialQuestionIndex={0}
      onConfirmAnswer={() => {}}
      onCompleteSet={() => {}}
      onExitRound={() => {
        exited = true;
      }}
      onSelectSound={() => {}}
      onConfirmSound={() => {}}
      motionEnabled={false}
    />
  );

  assert.ok(screen.getByRole('region', { name: 'محطة قيد التجهيز' }));
  assert.ok(screen.getByText('هذه النبضة مهيّأة ومغلّفة بالحرير'));
  fireEvent.click(screen.getAllByRole('button', { name: /العودة للمحاور/ })[0]);
  assert.equal(exited, true);
});

test('Husband Pre-Answer Blind Prediction saves secret guess before partner answers', () => {
  const realm = SAMPLE_REALMS[0];
  const set = realm.sets[0];
  const q1 = set.questions[0];
  const savedGuesses: Record<string, string[]> = {};

  render(
    <QuestionScreen
      realm={realm}
      set={set}
      savedAnswers={{}}
      initialQuestionIndex={0}
      partnerView={{
        partnerName: 'مريم',
        partnerAnswers: {},
        partnerPredictions: {},
        onSetPartnerPrediction: (questionId, guessedOptionIds) => {
          savedGuesses[questionId] = guessedOptionIds;
        },
      }}
      onConfirmAnswer={() => {}}
      onCompleteSet={() => {}}
      onExitRound={() => {}}
      onSelectSound={() => {}}
      onConfirmSound={() => {}}
      motionEnabled={false}
    />
  );

  fireEvent.click(screen.getByRole('button', { name: new RegExp(q1.options[1].label) }));
  fireEvent.click(screen.getByRole('button', { name: 'حفظ توقّعك السري' }));

  assert.deepEqual(savedGuesses[q1.id], [q1.options[1].id]);
  assert.ok(screen.getByText(/تم حفظ توقّعك السري/));
});

test('RealmsScreen renders Nightly Vibe Gate, Real-World Check-In, and opens pulses inside RealmLevelSheetModal', () => {
  const realm = SAMPLE_REALMS[0];
  const firstSet = realm.sets[0];
  const progress = createInitialProgress('wife', true);
  // Mark first set complete so pendingCheckIn triggers
  const completedProgress = {
    ...progress,
    answersBySet: {
      [firstSet.id]: Object.fromEntries(firstSet.questions.map((q) => [q.id, [q.options[0].id]])),
    },
    completedSetIds: [firstSet.id],
  };

  let pickedMood: string | null = null;
  let checkInOutcome = '';
  let reviewedSetId = '';

  render(
    <RealmsScreen
      realms={SAMPLE_REALMS}
      progress={completedProgress}
      initialRealmId={realm.id}
      onBack={() => {}}
      onSelectLevel={() => {}}
      onReviewCompletedSet={(_rId, sId) => {
        reviewedSetId = sId;
      }}
      onSelectSessionMood={(mood) => {
        pickedMood = mood;
      }}
      onRecordRealityCheckIn={(_setId, outcome) => {
        checkInOutcome = outcome;
      }}
      motionEnabled={false}
    />
  );

  // Nightly Vibe Gate
  fireEvent.click(screen.getByRole('button', { name: 'فضولية ومشاغبة' }));
  assert.equal(pickedMood, 'curious');

  // Real-World Check-In
  assert.ok(screen.getByRole('region', { name: 'متابعة خطوة الليلة السابقة' }));
  fireEvent.click(screen.getByRole('button', { name: 'جرّبناه وأشعلني' }));
  assert.equal(checkInOutcome, 'ignited');

  // Pulses appear inside the modal when opening the realm
  assert.equal(screen.queryByRole('tablist', { name: `نبضات ${realm.title}` }), null);
  fireEvent.click(screen.getByRole('button', { name: `فتح ${realm.title}` }));
  assert.ok(screen.getByText('اختاري مستوى الجرأة'));
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`${firstSet.title}.*مكتمل`) }));
  fireEvent.click(screen.getByRole('button', { name: /مراجعة البطاقات والقصاصات/ }));
  assert.equal(reviewedSetId, firstSet.id);
});

test('ModesScreen places المجلة المصوّرة first before نمط الأسئلة and launches MagazineScreen cleanly', async () => {
  const progress = createInitialProgress('wife', true);
  let openedMagazine = false;

  render(
    <ModesScreen
      modes={GAME_MODES}
      realms={SAMPLE_REALMS}
      progress={progress}
      onOpenMagazine={() => {
        openedMagazine = true;
      }}
      onExploreRealms={() => {}}
      motionEnabled={false}
    />
  );

  const listItems = screen.getAllByRole('listitem');
  assert.equal(listItems.length, 5);
  assert.match(listItems[0].textContent ?? '', /المجلة المصوّرة/);
  assert.match(listItems[1].textContent ?? '', /نمط الأسئلة/);

  fireEvent.click(screen.getByRole('button', { name: /تصفّح المجلة/ }));
  assert.equal(openedMagazine, true);
});

test('MagazineScreen loads 12 curated issues, opens tactile spreads without MCQs, and tracks explored pages', async () => {
  const progress = createInitialProgress('wife', true);
  const exploredCalls: Array<{ issueId: string; pageId: string }> = [];
  let openedRealms = false;

  render(
    <MagazineScreen
      mode={GAME_MODES[0]}
      progress={progress}
      onBack={() => {}}
      onExploreRealms={() => {
        openedRealms = true;
      }}
      onExplorePage={(issueId, pageId) => {
        exploredCalls.push({ issueId, pageId });
      }}
      onToggleFavoriteIssue={() => {}}
      onRevealScratch={() => {}}
      onSelectMoodChoice={() => {}}
      motionEnabled={false}
    />
  );

  // Verify all 4 transformation stages appear on the Magazine shelf
  await waitFor(() => {
    assert.ok(screen.getByText('الملكة أولاً'));
    assert.ok(screen.getByText('المرحلة ١'));
    assert.ok(screen.getByText('المرحلة ٤'));
  });

  // Open first issue
  const openBtns = screen.getAllByRole('button', { name: /تصفّح العدد/ });
  assert.equal(openBtns.length, 12);
  fireEvent.click(openBtns[0]);
  await waitFor(() => {
    assert.equal(exploredCalls[0]?.issueId, 'mag-01');
  });

  // Page 1 (Cover) -> Page 2 (Curtain slider)
  fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
  await waitFor(() => {
    assert.ok(screen.getByRole('slider', { name: 'تحريك ستار المقارنة' }));
  });

  // Page 2 -> Page 3 (Hotspot map)
  fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
  await waitFor(() => {
    assert.ok(screen.getByText('تفتّح الحوض حين يسقط الخوف'));
  });
  const hotspotBtns = screen
    .getAllByRole('button')
    .filter((b) => b.hasAttribute('aria-pressed'));
  assert.ok(hotspotBtns.length >= 2);
  fireEvent.click(hotspotBtns[1]);

  // Toggle continuous issue reading mode and verify all spreads & completion render seamlessly
  fireEvent.click(screen.getByRole('button', { name: 'قراءة العدد متصلاً' }));
  await waitFor(() => {
    assert.ok(screen.getByRole('button', { name: 'تصفّح صفحة بصفحة' }));
    assert.ok(screen.getByRole('slider', { name: 'تحريك ستار المقارنة' }));
    assert.ok(screen.getByRole('button', { name: 'العودة لرف الأعداد' }));
  });
  assert.equal(screen.queryByRole('button', { name: 'افتحي صفحات العدد' }), null);

  // Return to page-by-page mode and navigate to final page (6)
  fireEvent.click(screen.getByRole('button', { name: 'تصفّح صفحة بصفحة' }));
  for (let step = 0; step < 3; step += 1) {
    fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
  }

  await waitFor(() => {
    assert.ok(screen.getByRole('button', { name: 'العودة لرف الأعداد' }));
  });
  assert.equal(openedRealms, false);
});

test('MagazineScreen supports branching-story navigation, visual plates, and covenant-contract sealing in Issues 8 & 12', async () => {
  const progress = createInitialProgress('wife', true);
  const moodSelections: Array<{ issueId: string; choiceId: string }> = [];
  const discussed: string[] = [];

  render(
    <MagazineScreen
      mode={GAME_MODES[0]}
      progress={progress}
      initialIssueId="mag-08"
      onBack={() => {}}
      onExplorePage={() => {}}
      onToggleFavoriteIssue={() => {}}
      onRevealScratch={() => {}}
      onSelectMoodChoice={(issueId, choiceId) => {
        moodSelections.push({ issueId, choiceId });
      }}
      onDiscussInChat={(input) => {
        discussed.push(typeof input === 'string' ? input : input.text);
      }}
      motionEnabled={false}
    />
  );

  await waitFor(() => {
    assert.ok(screen.getByText(/عهد الحرير والسيادة/));
  });

  // Page 2 is branching-story with editorial visual plate
  fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
  await waitFor(() => {
    assert.ok(screen.getByText('خلف الباب المخملي: من يقود الليلة؟'));
  });
  assert.ok(screen.getByText('مسرح الحرير والسيادة · حرية الدور الكامل'));

  // Choose first path twice to reach an ending
  fireEvent.click(screen.getByRole('button', { name: /أمسك الوشاح وأبتسم/ }));
  await waitFor(() => {
    assert.ok(screen.getByRole('button', { name: /أغمض عينيك/ }));
  });
  fireEvent.click(screen.getByRole('button', { name: /أغمض عينيك/ }));

  await waitFor(() => {
    assert.ok(screen.getByText('تاج الملكة الآمرة'));
  });
  assert.equal(moodSelections[0]?.choiceId, 'm8-end-empress');

  // Share story whisper into chat
  fireEvent.click(screen.getByRole('button', { name: 'إرسال للدردشة' }));
  assert.equal(discussed.length, 1);

  // Page 3 is covenant-contract builder
  fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
  await waitFor(() => {
    assert.ok(screen.getByText('صمّمي عهد الليلة قبل أن تبدأ'));
  });

  fireEvent.click(screen.getByRole('button', { name: 'ختم ميثاق هذه الليلة' }));
  await waitFor(() => {
    assert.ok(screen.getByText('ميثاق مختوم بالتراضي والخصوصية'));
  });
  assert.ok(moodSelections.some((m) => m.issueId === 'mag-08' && m.choiceId === 'role-queen'));
});

test('MagazineScreen renders Issue 12 peak-boldness branching story and apex red covenant', async () => {
  const progress = createInitialProgress('wife', true);
  const moodSelections: Array<{ issueId: string; choiceId: string }> = [];

  render(
    <MagazineScreen
      mode={GAME_MODES[0]}
      progress={progress}
      initialIssueId="mag-12"
      onBack={() => {}}
      onExplorePage={() => {}}
      onToggleFavoriteIssue={() => {}}
      onRevealScratch={() => {}}
      onSelectMoodChoice={(issueId, choiceId) => {
        moodSelections.push({ issueId, choiceId });
      }}
      motionEnabled={false}
    />
  );

  await waitFor(() => {
    assert.ok(screen.getByText(/ذروة الشغف الحلال/));
  });

  fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
  await waitFor(() => {
    assert.ok(screen.getByText('ليلة الشمع الأحمر… ثلاثون دقيقة بلا تردّد'));
  });

  fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
  await waitFor(() => {
    assert.ok(screen.getByText('صمّمي «لائحة الجرأة القصوى» لليلتكِ'));
  });

  fireEvent.click(screen.getByRole('button', { name: 'ختم ليلة الجرأة القصوى' }));
  await waitFor(() => {
    assert.ok(screen.getByText('ميثاق مختوم بالتراضي والخصوصية'));
  });
  assert.ok(moodSelections.some((m) => m.issueId === 'mag-12' && m.choiceId === 'apex-empress'));
});

test('MagazineScreen opens dedicated Fantasy Chapter gallery, unfolds 4-stage marital scenes, favorites, and shares whispers without MCQ options', async () => {
  const progress = createInitialProgress('wife', true);
  const moodSelections: Array<{ issueId: string; choiceId: string }> = [];
  const discussed: string[] = [];

  render(
    <MagazineScreen
      mode={GAME_MODES[0]}
      progress={progress}
      onBack={() => {}}
      onExplorePage={() => {}}
      onToggleFavoriteIssue={() => {}}
      onRevealScratch={() => {}}
      onSelectMoodChoice={(issueId, choiceId) => {
        moodSelections.push({ issueId, choiceId });
      }}
      onDiscussInChat={(input) => {
        discussed.push(typeof input === 'string' ? input : input.text);
      }}
      motionEnabled={false}
    />
  );

  await waitFor(() => {
    assert.ok(screen.getByRole('button', { name: /فتح باب الخيالات/ }));
  });

  // Open the Fantasy Chapter Hub and verify all 5 chapters render visibly
  fireEvent.click(screen.getByRole('button', { name: /فتح باب الخيالات/ }));
  await waitFor(() => {
    assert.ok(screen.getByText('باب الخيالات الزوجية المصوّرة'));
    assert.ok(screen.getByText(/الاعتراف الصريح وفتح الجسد بيديكِ/));
    assert.ok(screen.getByText(/وهج القمة، الختام الدافئ، والجولة الثانية/));
  });

  // Open first fantasy scene -> unbroken continuous 4-beat flow without mode toggle clutter
  const openSceneBtns = screen.getAllByRole('button', { name: /عيشي المشهد/ });
  assert.equal(openSceneBtns.length, 4);
  fireEvent.click(openSceneBtns[0]);

  await waitFor(() => {
    assert.ok(screen.getByText('١ · المشهد البصري'));
    assert.ok(screen.getByText('٢ · تصاعد الحواس'));
    assert.ok(screen.getByText('٣ · ذروة الصورة'));
    assert.ok(screen.getByText('٤ · الهمس والاحتواء'));
    assert.ok(screen.getByText('التفسير العصبي والحسّي للمشهد'));
  });
  assert.equal(screen.queryByRole('button', { name: 'وضع المحطات' }), null);
  assert.ok(moodSelections.some((m) => m.issueId === 'fantasy-seen-fant-01' && m.choiceId === '1'));

  // Bookmark & send whisper to chat
  fireEvent.click(screen.getByRole('button', { name: /حفظ .* في الخيالات المفضلة/ }));
  assert.ok(moodSelections.some((m) => m.issueId === 'fantasy-fav-fant-01' && m.choiceId === '1'));

  fireEvent.click(screen.getByRole('button', { name: 'إرسال للدردشة' }));
  assert.equal(discussed.length, 1);

  // Verify ReaderErgonomicsBar switches typography scale and activates 4-6 pelvic breath coach inside Fantasy scene
  const largeSizeBtn = screen.getByRole('button', { name: 'كبير' });
  fireEvent.click(largeSizeBtn);
  assert.equal(largeSizeBtn.getAttribute('aria-pressed'), 'true');
  assert.ok(document.querySelector('.ad-reader-scale-lg'));

  fireEvent.click(screen.getByRole('button', { name: /إرخاء الحوض بالتنفّس/ }));
  await waitFor(() => {
    assert.ok(screen.getByText(/شهيقٌ هادئ عبر الأنف/));
    assert.ok(screen.getByText(/املئي أسفل بطنكِ ببطء/));
  });
});

test('MagazineScreen WaxSealSpread opens confession envelope and shares whisper directly into chat', async () => {
  const progress = createInitialProgress('wife', true);
  const discussed: string[] = [];

  render(
    <MagazineScreen
      mode={GAME_MODES[0]}
      progress={progress}
      initialIssueId="mag-04"
      onBack={() => {}}
      onExplorePage={() => {}}
      onToggleFavoriteIssue={() => {}}
      onRevealScratch={() => {}}
      onSelectMoodChoice={() => {}}
      onDiscussInChat={(input) => {
        discussed.push(typeof input === 'string' ? input : input.text);
      }}
      motionEnabled={false}
    />
  );

  // Page 2 in Issue 4 is a wax-seal confession spread
  const nextPageBtn = await screen.findByRole('button', { name: 'الصفحة التالية' });
  fireEvent.click(nextPageBtn);
  const sealBtn = await screen.findByRole('button', { name: /اكشفي السرّ/ });
  fireEvent.click(sealBtn);

  const shareBtn = await screen.findByRole('button', { name: 'إرسال للدردشة' });
  fireEvent.click(shareBtn);
  assert.equal(discussed.length, 1);
  assert.match(discussed[0], /صوتكِ الواضح يوجّه زوجكِ/);
});
