import fs from 'node:fs';
import path from 'node:path';
import { GAME_REALMS } from '../src/data/gameData';
import { REALM_CLUSTERS } from '../src/data/realmClusters';
import type {
  BoundaryDriver,
  GameRealm,
  OptionToneTag,
  QuestionChoiceVariant,
  QuestionOption,
} from '../src/data/types';

const BANNED_TOXIC_ALWAYS_PATTERNS: Array<{ term: string; regex: RegExp }> = [
  { term: 'إهانة', regex: /[إا]هان[ةه]/ },
  { term: 'إذلال', regex: /[إا]ذلال/ },
  { term: 'تحقير', regex: /تحقير/ },
  { term: 'تمزق', regex: /تمزق/ },
  { term: 'تدمير', regex: /تدمير/ },
];

const BANNED_NON_DIAGNOSTIC_PATTERNS: Array<{ term: string; regex: RegExp }> = [
  { term: 'قذارة', regex: /قذار[ةه]/ },
  { term: 'مقزز', regex: /مقزز[ةه]?/ },
  { term: 'وسخ', regex: /(^|\s)وسخ/ },
  { term: 'قذر', regex: /قذر[ةه]?/ },
  { term: 'متسخ', regex: /متسخ[ةه]?/ },
  { term: 'كسر', regex: /(^|\s)كسر(\s|$)/ },
  { term: 'ألم', regex: /(^|\s)[أا]لم(\s|$)/ },
  { term: 'انهيار', regex: /انهيار/ },
  { term: 'نظافة', regex: /نظاف[ةه]/ },
];

// v19.1: Block developer metadata codes or cold clinical survey jargon from leaking into user-facing Arabic copy
const RAW_META_IN_COPY_FORBIDDEN =
  /\b(social_taboo|moral_conviction|misinformation|fear_pain_disgust|fear_judgment|body_shame|past_memory|relational_safety|partner_behavior|outer-only|full-stop|revisable|isAutonomousDesire|erotic-split|spoken-confession|Tier\s*[1-5]|languageLadderTier|isHardBoundary|boundaryDriver)\b/i;
const COLD_CLINICAL_FORBIDDEN =
  /ما المصدر الأثقل|صوت التربية والعيب الاجتماعي|قناعة قيمية|تصور نظري|في ذهن كل امرأة|بعد تفكيك المخاوف|تبقى هذه القصاصة محفوظة في السجل/;
const V19_COVERT_THERAPY_LEAK =
  /موروث|برمجة|تفكيك|عقد[ةه]?\s+الماضي|بعد\s+ما\s+تكلمنا|دخلتِ\s+(هذه|هذي)\s+الليلة.*وطلعتِ|تتخلصين\s+من\s+عقد/;
// v20.0: Allow unfiltered bold explicit words across all stages when serving axis depth; reserve hard bans for dignity-destruction, pathologizing refusal, anatomical falsehoods, and typos.
const DIALECT_CLASH_FORBIDDEN =
  /(^|\s)(إيش|ايش|برضه|دفش|حراماً|خلفى|ذي|خد\s+راحتك|حيو[ةه]|يمداعب|يخلل|أبرزي\s+فتحتي|لذة\s+أطراف|تتسرب\s+مني\s+كلام)(\s|[؟!.،]|$)/;
const MSA_COLLOQUIAL_COLLISION =
  /(^|\s)[\u0621-\u064A]+تُ(\s|[؟!.،]|$).*?(^|\s)(كذا|وش|الحين|ذي|أبغى|ودّك|هالحركات)(\s|[؟!.،]|$)/;

const VALID_CHOICE_VARIANTS = new Set<QuestionChoiceVariant>([
  'spectrum',
  'erotic-split',
  'spoken-confession',
]);
const VALID_BOUNDARY_DRIVERS = new Set<BoundaryDriver>([
  'social_taboo',
  'moral_conviction',
  'misinformation',
  'fear_pain_disgust',
  'fear_judgment',
  'body_shame',
  'past_memory',
  'relational_safety',
  'partner_behavior',
]);

// v20.0: Block dignity-shattering self-degradation, religious alienation, and pathologizing refusal
const V20_TOXIC_ABUSE_OR_BLASPHEMY =
  /كسر\s+(كل\s+)?قيمت|يكسرني|أتكسر|إله[ةه]\s+فاجر[ةه]|معبودت[ه]|انهيار\s+عصبي|يدمرني|يشل\s+جسدي/;
// v20.0: Anatomical precision — rear anus/buttocks do not self-lubricate with vaginal wetness
const V20_PHYSIOLOGY_ERRORS =
  /(طيز|فتحت|مؤخرت|دبر)[^\n.!؟،]{0,18}(يبتل|تبتل|ابتلال|تتبلل)|(ابتلال|بلل)\s+(?:حار\s+)?(?:(?:في|من|داخل)\s+)?(طيز|فتحت|مؤخرت|دبر)/;
const FOURTH_WALL_FORBIDDEN =
  /محورنا|من محور|عقدة\s+المحور|بقية رحلتكما|بعد أن مررنا|النبضة (الأولى|الثانية|الثالثة)|على هذا المقياس|اختاري القطب|\d+[%٪]/;
const V19_FOURTH_WALL_EXTRA = /(هذه|في)\s+(المرحلة|اللعبة)/;
const STIFF_LITERARY_FORBIDDEN =
  /كل إنش|تحمرّ? وجنتاي|تتخشّ?ب ملامحي|ينزاح جبل|سيدة جسدي|تلك البقعة|هذا الجانب الخلفي/;
const V19_STIFF_LITERARY_EXTRA =
  /تتأجج\s+مشاعري|قمة\s+النضج|نعمة\s+الوصال|تتعارض\s+قناعاتي|هذا\s+الموضع|أي\s+تركيز\s+حسي|بزهوٍ?\s+أنثوي|ببرودٍ?\s+واضح|تفقده\s+صوابه|قشعريرة\s+جلدي|تنساب\s+شفتاه|فتستسلم\s+لك\s+طائعة|تزحف\s+كف|تثبت\s+أن\s+أعصابكِ|علامة\s+نضج|يُغلق\s+الملف/;
const V19_TOXIC_EXTRA: Array<{ term: string; regex: RegExp }> = [
  { term: 'غصب', regex: /(^|\s)غصب/ },
  { term: 'نزيف', regex: /نزيف/ },
];
const COERCIVE_TIP_FORBIDDEN = /تمنّعها.*دلع|لعبة\s+إغراء.*إصرار|لا\s+تستسلم\s+لرفضها/;
// Keep Axis 1 (a01) clean of Stage 3/4 prep recipes (mirrors/warm oil/cleansing rituals) even with explicit vocabulary
const A01_OVERLAP_TERMS =
  /زيت دافئ|العطر والزيت|تدور أطراف أصابعه|التقبيل الدافئ على حافتها|طوال اللعق|في المرآة/;
const MORNING_IN_NIGHT_DARE = /الصباح التالي/;
const TIP_PADDING_INTENSIFIERS = /(تماماً|نهائياً|أبداً|دوماً|كلياً)/g;
const EXPECTED_STAGE_TIER_CURVES: Record<number, readonly [number, number, number, number, number]> = {
  1: [1, 1, 2, 2, 2],
  2: [2, 2, 2, 3, 3],
  3: [2, 3, 3, 3, 4],
  4: [3, 3, 4, 4, 4],
  5: [4, 4, 5, 5, 5],
  6: [4, 5, 5, 5, 5],
};
const DRY_OPTIONS = new Set(['عادي', 'لا يهمني', 'محايد', 'أوافق أحياناً']);
// Allow Arabic punctuation (؟, «», parentheses) while rejecting regex meta-syntax characters
const REGEX_UNSAFE_CHARS = /[[\]{}*+^$|\\]/;

const EXPECTED_PULSE_SUFFIXES = ['s1', 's2', 's3', 's4', 's5'] as const;

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function getAxisNum(realm: GameRealm): number {
  const match = /^a(\d+)$/i.exec(realm.id);
  return match ? Number.parseInt(match[1], 10) : realm.order;
}

function isAuthoredAxis(realm: GameRealm): boolean {
  return realm.sets.some((s) => s.questions.length > 0);
}

function collectTextFields(
  realm: GameRealm
): Array<{ location: string; text: string; isSceneText: boolean; isDiagnosticContext: boolean }> {
  const entries: Array<{
    location: string;
    text: string;
    isSceneText: boolean;
    isDiagnosticContext: boolean;
  }> = [
    {
      location: `${realm.id}.tagline`,
      text: realm.tagline,
      isSceneText: false,
      isDiagnosticContext: false,
    },
    {
      location: `${realm.id}.description`,
      text: realm.description,
      isSceneText: false,
      isDiagnosticContext: false,
    },
  ];
  if (realm.primingWhisper) {
    entries.push({
      location: `${realm.id}.primingWhisper`,
      text: realm.primingWhisper,
      isSceneText: true,
      isDiagnosticContext: false,
    });
  }
  for (const set of realm.sets) {
    entries.push({
      location: `${set.id}.subtitle`,
      text: set.subtitle,
      isSceneText: false,
      isDiagnosticContext: false,
    });
    for (const q of set.questions) {
      if (q.gentleLeadIn) {
        entries.push({
          location: `${q.id}.gentleLeadIn`,
          text: q.gentleLeadIn,
          isSceneText: true,
          isDiagnosticContext: false,
        });
      }
      entries.push({
        location: `${q.id}.prompt`,
        text: q.prompt,
        isSceneText: true,
        isDiagnosticContext: false,
      });
      if (q.tonightMicroDare) {
        entries.push({
          location: `${q.id}.tonightMicroDare`,
          text: q.tonightMicroDare,
          isSceneText: true,
          isDiagnosticContext: false,
        });
      }
      for (const opt of q.options) {
        const isDiag = Boolean(opt.boundaryDriver || opt.isHardBoundary);
        entries.push({
          location: `${q.id}.${opt.id}.label`,
          text: opt.label,
          isSceneText: true,
          isDiagnosticContext: isDiag,
        });
        if (opt.reflection) {
          entries.push({
            location: `${q.id}.${opt.id}.reflection`,
            text: opt.reflection,
            isSceneText: true,
            isDiagnosticContext: isDiag,
          });
        }
        if (opt.partnerTip) {
          entries.push({
            location: `${q.id}.${opt.id}.partnerTip`,
            text: opt.partnerTip,
            isSceneText: true,
            isDiagnosticContext: isDiag,
          });
        }
      }
    }
  }
  return entries;
}

function validateStructuralSkeleton(realms: GameRealm[]): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const cwd = process.cwd();

  if (realms.length !== 24) {
    errors.push(`[structure] Expected 24 axes (a01..a24), found ${realms.length}`);
  }

  let totalSets = 0;
  const seenRealmIds = new Set<string>();

  for (let i = 0; i < realms.length; i += 1) {
    const realm = realms[i];
    const expectedId = `a${String(i + 1).padStart(2, '0')}`;
    if (seenRealmIds.has(realm.id)) {
      errors.push(`[structure] Duplicate realm id "${realm.id}"`);
    }
    seenRealmIds.add(realm.id);
    if (realm.id !== expectedId) {
      errors.push(`[structure] Expected realm at index ${i} to have id "${expectedId}", got "${realm.id}"`);
    }

    const expectedCluster = REALM_CLUSTERS.find((c) => c.orders.includes(realm.order));
    if (!expectedCluster) {
      errors.push(`[${realm.id}] Order ${realm.order} is not assigned in REALM_CLUSTERS`);
    } else {
      if (realm.readinessTier !== expectedCluster.stageNumber) {
        errors.push(
          `[${realm.id}] readinessTier (${realm.readinessTier}) does not match stage cluster (${expectedCluster.stageNumber})`
        );
      }
      if (realm.stageRole !== expectedCluster.id) {
        errors.push(
          `[${realm.id}] stageRole ("${realm.stageRole}") does not match cluster id ("${expectedCluster.id}")`
        );
      }
    }

    if (!realm.primingWhisper?.trim()) {
      errors.push(`[${realm.id}] Missing realm.primingWhisper`);
    }

    if (!realm.artworkSrc.startsWith('/src/assets/images/')) {
      errors.push(`[${realm.id}] Invalid artworkSrc "${realm.artworkSrc}"`);
    } else {
      const diskPath = path.join(cwd, realm.artworkSrc.replace(/^\//, ''));
      if (!fs.existsSync(diskPath)) {
        errors.push(`[${realm.id}] Missing artwork file on disk: ${diskPath}`);
      }
    }

    if (realm.sets.length !== 5) {
      errors.push(`[${realm.id}] Expected 5 pulses (s1..s5), found ${realm.sets.length}`);
    }

    realm.sets.forEach((set, idx) => {
      totalSets += 1;
      const expectedSetId = `${realm.id}${EXPECTED_PULSE_SUFFIXES[idx] ?? `s${idx + 1}`}`;
      if (set.id !== expectedSetId) {
        errors.push(`[${realm.id}] Expected pulse ${idx + 1} id "${expectedSetId}", got "${set.id}"`);
      }
    });
  }

  if (totalSets !== 120) {
    errors.push(`[structure] Expected 120 total pulses (24 × 5), found ${totalSets}`);
  }

  return { errors, warnings };
}

function pushV19Issue(
  isStrict: boolean,
  errors: string[],
  warnings: string[],
  message: string
): void {
  if (isStrict) {
    errors.push(message);
  } else {
    warnings.push(message);
  }
}

function validateAuthoredAxis(
  realm: GameRealm,
  allQuestionOrderMap: Map<string, number>,
  seenPromptsGlobal: Map<string, string>,
  strictV19Cli: boolean
): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const axisNum = getAxisNum(realm);

  let totalQuestions = 0;
  let alternateModeQuestions = 0;
  let choiceQuestions = 0;
  let autonomousDesireQuestions = 0;
  let gentleLeadInCount = 0;
  let moralConvictionQuestions = 0;
  let misinformationQuestions = 0;
  let buttocksPromptCount = 0;
  let hshrUsageCount = 0;
  let bureaucraticTipOpeners = 0;
  const autoDesireSlotCounts = new Map<number, number>();
  const openerStemCounts = new Map<string, number>();
  const tonePositionCounts = new Map<OptionToneTag, Map<number, number>>();
  const stageNum = realm.readinessTier ?? Math.ceil(axisNum / 4);
  const expectedTierCurve = EXPECTED_STAGE_TIER_CURVES[stageNum];

  const usesV19Axis = realm.sets.some((s) =>
    s.questions.some(
      (q) =>
        Boolean(q.isAutonomousDesire) ||
        q.options.some((o) => Boolean(o.boundaryDriver || o.scopedBoundary || o.revisable))
    )
  );
  const enforceStrictV19 = strictV19Cli || usesV19Axis;

  for (const { location, text, isSceneText, isDiagnosticContext } of collectTextFields(realm)) {
    for (const rule of BANNED_TOXIC_ALWAYS_PATTERNS) {
      if (rule.regex.test(text)) {
        errors.push(`[${location}] Contains banned toxic term "${rule.term}": "${text}"`);
      }
    }
    for (const rule of V19_TOXIC_EXTRA) {
      if (rule.regex.test(text)) {
        pushV19Issue(
          enforceStrictV19,
          errors,
          warnings,
          `[${location}] v19.1 banned coercive/clinical term "${rule.term}": "${text}"`
        );
      }
    }
    if (!isDiagnosticContext) {
      for (const rule of BANNED_NON_DIAGNOSTIC_PATTERNS) {
        if (rule.regex.test(text)) {
          errors.push(`[${location}] Contains banned term "${rule.term}": "${text}"`);
        }
      }
    }
    if (isSceneText && RAW_META_IN_COPY_FORBIDDEN.test(text)) {
      errors.push(`[${location}] Raw technical metadata tag leaked into copy: "${text}"`);
    }
    if (isSceneText && COLD_CLINICAL_FORBIDDEN.test(text)) {
      errors.push(`[${location}] Cold clinical survey phrasing detected: "${text}"`);
    }
    if (isSceneText && V19_COVERT_THERAPY_LEAK.test(text)) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${location}] v19.3 covert-diagnostic leak (avoid mentioning موروث/برمجة/تفكيك in scene text): "${text}"`
      );
    }
    if (isSceneText && DIALECT_CLASH_FORBIDDEN.test(text)) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${location}] Clashing regional slang or spelling slip detected: "${text}"`
      );
    }
    if (isSceneText && MSA_COLLOQUIAL_COLLISION.test(text)) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${location}] Clashing classical -tu verb ending mixed with colloquial phrasing: "${text}"`
      );
    }
    if (isSceneText && V20_TOXIC_ABUSE_OR_BLASPHEMY.test(text)) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${location}] v20.0 dignity-breaking, alien blasphemy, or pathologizing refusal term detected: "${text}"`
      );
    }
    if (isSceneText && V20_PHYSIOLOGY_ERRORS.test(text)) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${location}] v20.0 anatomical error (rear anus does not self-lubricate — wetness belongs to the vulva/vagina): "${text}"`
      );
    }
    if (isSceneText && FOURTH_WALL_FORBIDDEN.test(text)) {
      errors.push(`[${location}] Fourth-wall / meta-test phrasing detected: "${text}"`);
    }
    if (isSceneText && V19_FOURTH_WALL_EXTRA.test(text)) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${location}] v19.1 fourth-wall reference detected: "${text}"`
      );
    }
    if (isSceneText && STIFF_LITERARY_FORBIDDEN.test(text)) {
      errors.push(`[${location}] Stiff literary / translated phrasing detected: "${text}"`);
    }
    if (isSceneText && V19_STIFF_LITERARY_EXTRA.test(text)) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${location}] v19.1 stiff/clinical literary phrase detected: "${text}"`
      );
    }
    if (axisNum === 1 && A01_OVERLAP_TERMS.test(text)) {
      errors.push(`[${location}] Axis 1 scope overlap with later tactile/prep axis: "${text}"`);
    }
  }

  for (let setIdx = 0; setIdx < realm.sets.length; setIdx += 1) {
    const set = realm.sets[setIdx];
    if (set.questions.length === 0) {
      warnings.push(`[${set.id}] Pulse has 0 questions while axis "${realm.id}" has authored content`);
      continue;
    }
    if (set.questions.length < 5 || set.questions.length > 6) {
      errors.push(
        `[${set.id}] Contract requires 5–6 questions per pulse (found ${set.questions.length})`
      );
    }

    const pulseTiers: number[] = [];

    for (let qIdx = 0; qIdx < set.questions.length; qIdx += 1) {
      const q = set.questions[qIdx];
      totalQuestions += 1;
      if (q.isAutonomousDesire) {
        autonomousDesireQuestions += 1;
        autoDesireSlotCounts.set(qIdx, (autoDesireSlotCounts.get(qIdx) ?? 0) + 1);
      }
      if (/ردف/.test(q.prompt)) {
        buttocksPromptCount += 1;
      }
      if (/حشر/.test(q.prompt) || q.options.some((o) => /حشر/.test(o.label))) {
        hshrUsageCount += 1;
      }
      for (const openerStem of ['حين تكونين وحدك', 'في خلوتك', 'في عتمة الغرفة', 'تخيّلي']) {
        if (q.prompt.trim().startsWith(openerStem)) {
          openerStemCounts.set(openerStem, (openerStemCounts.get(openerStem) ?? 0) + 1);
        }
      }
      if (q.options.some((o) => o.boundaryDriver === 'moral_conviction')) {
        moralConvictionQuestions += 1;
      }
      if (q.options.some((o) => o.boundaryDriver === 'misinformation')) {
        misinformationQuestions += 1;
      }
      if (q.choiceVariant && !VALID_CHOICE_VARIANTS.has(q.choiceVariant)) {
        errors.push(`[${q.id}] Invalid choiceVariant "${String(q.choiceVariant)}"`);
      }
      const kind = q.interactionKind ?? 'choice';
      if (kind !== 'choice') {
        alternateModeQuestions += 1;
      } else {
        choiceQuestions += 1;
      }

      const normalizedPrompt = q.prompt.trim().replace(/\s+/g, ' ');
      const existingPromptOwner = seenPromptsGlobal.get(normalizedPrompt);
      if (existingPromptOwner && existingPromptOwner !== q.id) {
        errors.push(`[${q.id}] Duplicate question prompt matches "${existingPromptOwner}"`);
      } else {
        seenPromptsGlobal.set(normalizedPrompt, q.id);
      }

      if (
        typeof q.languageLadderTier !== 'number' ||
        !Number.isInteger(q.languageLadderTier) ||
        q.languageLadderTier < 1 ||
        q.languageLadderTier > 5
      ) {
        errors.push(`[${q.id}] Missing or invalid languageLadderTier (expected integer 1..5)`);
      } else {
        pulseTiers.push(q.languageLadderTier);
        if (axisNum <= 16 && q.languageLadderTier === 5) {
          warnings.push(
            `[${q.id}] languageLadderTier=5 appears in axis a${String(axisNum).padStart(2, '0')} (normally reserved for Stages 5–6)`
          );
        }
      }

      if (q.followUpToQuestionId) {
        if (q.followUpToQuestionId === q.id) {
          errors.push(`[${q.id}] followUpToQuestionId cannot reference itself`);
        } else if (!allQuestionOrderMap.has(q.followUpToQuestionId)) {
          errors.push(
            `[${q.id}] followUpToQuestionId "${q.followUpToQuestionId}" does not resolve to an authored question`
          );
        } else {
          const selfOrder = allQuestionOrderMap.get(q.id) ?? 0;
          const refOrder = allQuestionOrderMap.get(q.followUpToQuestionId) ?? 0;
          if (refOrder >= selfOrder) {
            warnings.push(
              `[${q.id}] followUpToQuestionId "${q.followUpToQuestionId}" appears at or after this question`
            );
          }
        }
      }

      if (q.gentleLeadIn) {
        gentleLeadInCount += 1;
        const w = countWords(q.gentleLeadIn);
        if (w < 6 || w > 12) {
          warnings.push(`[${q.id}] gentleLeadIn has ${w} words (v19.2 target 6–12)`);
        }
      }

      const promptWords = countWords(q.prompt);
      if (kind === 'choice') {
        if (promptWords < 22 || promptWords > 42) {
          warnings.push(`[${q.id}] scene prompt has ${promptWords} words (v19.2 target 22–42)`);
        }
      } else if (promptWords < 12 || promptWords > 28) {
        warnings.push(`[${q.id}] fast-mode prompt has ${promptWords} words (v19.2 target 12–28)`);
      }

      if (q.tonightMicroDare) {
        const dareWords = countWords(q.tonightMicroDare);
        if (dareWords < 8 || dareWords > 18) {
          warnings.push(`[${q.id}] tonightMicroDare has ${dareWords} words (v19.2 target 8–18)`);
        }
        if (axisNum !== 23 && MORNING_IN_NIGHT_DARE.test(q.tonightMicroDare)) {
          pushV19Issue(
            enforceStrictV19,
            errors,
            warnings,
            `[${q.id}] tonightMicroDare schedules next-morning action outside a23: "${q.tonightMicroDare}"`
          );
        }
      }

      if (kind === 'choice') {
        if (q.options.length < 5 || q.options.length > 6) {
          errors.push(`[${q.id}] choice question must have 5 or 6 options (found ${q.options.length})`);
        }
        if (q.choiceVariant === 'erotic-split') {
          const hardCount = q.options.filter((o) => o.isHardBoundary === true).length;
          const valveCount = q.options.filter(
            (o) =>
              o.scopedBoundary === 'outer-only' ||
              (!o.isHardBoundary &&
                (o.toneTag === 'curiosity' || o.toneTag === 'safety' || o.toneTag === 'hesitation'))
          ).length;
          if (q.options.length !== 5 || hardCount < 1 || valveCount < 1) {
            pushV19Issue(
              enforceStrictV19,
              errors,
              warnings,
              `[${q.id}] erotic-split must follow 3+1+1 rule (3 hot + 1 curiosity/safety/outer-only valve + 1 hard boundary)`
            );
          }
        }
        q.options.forEach((opt, optIdx) => {
          if (!opt.toneTag) return;
          let posMap = tonePositionCounts.get(opt.toneTag);
          if (!posMap) {
            posMap = new Map<number, number>();
            tonePositionCounts.set(opt.toneTag, posMap);
          }
          posMap.set(optIdx, (posMap.get(optIdx) ?? 0) + 1);
        });
      } else if (kind === 'scale') {
        if (q.options.length !== 5 || q.allowMultiple) {
          errors.push(`[${q.id}] scale question must have 5 single-select options`);
        }
      } else if (kind === 'binary-triage') {
        if (q.options.length !== 3 || q.allowMultiple) {
          errors.push(`[${q.id}] binary-triage question must have 3 single-select poles`);
        }
      } else if (kind === 'priority-rank') {
        if (!q.allowMultiple || q.minSelect !== 2 || q.maxSelect !== 2 || q.options.length !== 4) {
          errors.push(
            `[${q.id}] priority-rank question must have 4 options with minSelect=2, maxSelect=2`
          );
        }
      }

      q.options.forEach((opt: QuestionOption) => {
        if (opt.boundaryDriver) {
          if (!VALID_BOUNDARY_DRIVERS.has(opt.boundaryDriver)) {
            errors.push(`[${q.id}.${opt.id}] Invalid boundaryDriver "${String(opt.boundaryDriver)}"`);
          }
        }
        if (opt.scopedBoundary) {
          if (opt.scopedBoundary !== 'outer-only' && opt.scopedBoundary !== 'full-stop') {
            errors.push(`[${q.id}.${opt.id}] Invalid scopedBoundary "${String(opt.scopedBoundary)}"`);
          }
          if (opt.isHardBoundary !== true) {
            errors.push(`[${q.id}.${opt.id}] scopedBoundary requires isHardBoundary: true`);
          }
        }
        if (DRY_OPTIONS.has(opt.label.trim())) {
          errors.push(`[${q.id}.${opt.id}] Dry generic option label disallowed: "${opt.label}"`);
        }
        if (REGEX_UNSAFE_CHARS.test(opt.label)) {
          errors.push(
            `[${q.id}.${opt.id}] Option label contains regex-unsafe characters: "${opt.label}"`
          );
        }
        if (!opt.toneTag) {
          errors.push(`[${q.id}.${opt.id}] Missing toneTag`);
        }
        if (typeof opt.isHardBoundary !== 'boolean') {
          errors.push(`[${q.id}.${opt.id}] Missing boolean isHardBoundary`);
        }
        if (!opt.reflection?.trim()) {
          errors.push(`[${q.id}.${opt.id}] Missing reflection`);
        } else {
          const refWords = countWords(opt.reflection);
          if (refWords < 8 || refWords > 16) {
            warnings.push(`[${q.id}.${opt.id}] reflection has ${refWords} words (v19.2 target 8–16)`);
          }
        }
        if (!opt.partnerTip?.trim()) {
          errors.push(`[${q.id}.${opt.id}] Missing partnerTip`);
        } else {
          if (/^(يُ?منع|ممنوع)\b/.test(opt.partnerTip.trim())) {
            bureaucraticTipOpeners += 1;
          }
          if (COERCIVE_TIP_FORBIDDEN.test(opt.partnerTip)) {
            errors.push(`[${q.id}.${opt.id}] Ambiguous coercive tip encouraging ignoring refusal: "${opt.partnerTip}"`);
          }
          const tipWords = countWords(opt.partnerTip);
          if (tipWords < 12 || tipWords > 24) {
            warnings.push(`[${q.id}.${opt.id}] partnerTip has ${tipWords} words (v19.3 target 12–24)`);
          }
          const intensifierMatches = opt.partnerTip.match(TIP_PADDING_INTENSIFIERS);
          if (intensifierMatches && intensifierMatches.length >= 2) {
            warnings.push(
              `[${q.id}.${opt.id}] partnerTip uses multiple padding intensifiers (${intensifierMatches.join(', ')}); prefer concrete touch/voice detail`
            );
          }
        }

        const labelWords = countWords(opt.label);
        if (kind === 'choice' && (labelWords < 7 || labelWords > 16)) {
          warnings.push(`[${q.id}.${opt.id}] choice label has ${labelWords} words (v19.2 target 7–16)`);
        }
        if (kind !== 'choice' && (labelWords < 4 || labelWords > 10)) {
          warnings.push(`[${q.id}.${opt.id}] compact label has ${labelWords} words (v19.2 target 4–10)`);
        }
      });
    }

    if (expectedTierCurve && pulseTiers.length > 0) {
      const targetTier = expectedTierCurve[setIdx];
      if (!pulseTiers.includes(targetTier) || pulseTiers.some((t) => t > targetTier + 1)) {
        pushV19Issue(
          enforceStrictV19,
          errors,
          warnings,
          `[${set.id}] languageLadderTier [${Array.from(new Set(pulseTiers)).join(',')}] deviates from stage-${stageNum} expected curve tier ${targetTier}`
        );
      }
    }
  }

  if (totalQuestions > 0) {
    const altRatio = alternateModeQuestions / totalQuestions;
    if (altRatio < 0.25) {
      errors.push(
        `[${realm.id}] Alternate interaction kinds too low (${alternateModeQuestions}/${totalQuestions} = ${(altRatio * 100).toFixed(0)}%; required >= 25%, target 32–40%)`
      );
    } else if (altRatio < 0.32) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${realm.id}] Alternate interaction kinds below v19.1 target (${alternateModeQuestions}/${totalQuestions} = ${(altRatio * 100).toFixed(0)}%; target 32–40%)`
      );
    }
    const leadInRatio = gentleLeadInCount / totalQuestions;
    if (leadInRatio > 0.5) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${realm.id}] gentleLeadIn ratio exceeds 50% ceiling (${gentleLeadInCount}/${totalQuestions} = ${(leadInRatio * 100).toFixed(0)}%)`
      );
    }
    if (autonomousDesireQuestions / totalQuestions < 0.24) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${realm.id}] Autonomous female desire ratio is low (${autonomousDesireQuestions}/${totalQuestions}; v19.1 target ~30%)`
      );
    }
    for (const [slotIdx, cnt] of autoDesireSlotCounts.entries()) {
      if (cnt >= 4) {
        pushV19Issue(
          enforceStrictV19,
          errors,
          warnings,
          `[${realm.id}] isAutonomousDesire clusters in question slot q${slotIdx + 1} (${cnt}/5 pulses; max 3)`
        );
      }
    }
    for (const [stem, cnt] of openerStemCounts.entries()) {
      if (cnt >= 4) {
        pushV19Issue(
          enforceStrictV19,
          errors,
          warnings,
          `[${realm.id}] Repetitive prompt opener "${stem}" appears ${cnt} times (max 3 per axis)`
        );
      }
    }
    if (buttocksPromptCount > 14) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${realm.id}] Lexical monotony: "ردفيكِ/ردف" appears in ${buttocksPromptCount}/${totalQuestions} prompts (max 14)`
      );
    }
    if (hshrUsageCount >= 10) {
      warnings.push(
        `[${realm.id}] Lexical monotony: "حشر" appears across ${hshrUsageCount}/${totalQuestions} questions (vary explicit verbs: إدخال، ملامسة، دفع، فتح، امتلاء)`
      );
    }
    if (moralConvictionQuestions > 6) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${realm.id}] moral_conviction over-represented (${moralConvictionQuestions}/${totalQuestions} questions; max 6)`
      );
    }
    if (axisNum === 1 && misinformationQuestions < 3) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${realm.id}] misinformation under-represented in Axis 1 (${misinformationQuestions} questions; min 3)`
      );
    }
    if (bureaucraticTipOpeners >= 10) {
      pushV19Issue(
        enforceStrictV19,
        errors,
        warnings,
        `[${realm.id}] Repetitive bureaucratic partnerTip opener ("يُمنع/ممنوع") appears ${bureaucraticTipOpeners} times (vary natural male guidance)`
      );
    }
  }

  if (choiceQuestions >= 4) {
    for (const [toneTag, posMap] of tonePositionCounts.entries()) {
      for (const [posIndex, count] of posMap.entries()) {
        const ratio = count / choiceQuestions;
        if (ratio > 0.4) {
          errors.push(
            `[${realm.id}] Option rotation failed: toneTag "${toneTag}" appears at index ${posIndex} in ${count}/${choiceQuestions} (${(ratio * 100).toFixed(0)}% > 40%)`
          );
        }
      }
    }
  }

  return { errors, warnings };
}

function main() {
  const requireContent = process.argv.includes('--require-content');
  const strictV19Cli = process.argv.includes('--strict-v19');
  const structural = validateStructuralSkeleton(GAME_REALMS);

  let totalErrors = structural.errors.length;
  let totalWarnings = structural.warnings.length;

  for (const w of structural.warnings) {
    console.warn(`  WARN  ${w}`);
  }
  for (const e of structural.errors) {
    console.error(`  ERROR ${e}`);
  }

  const allQuestionOrderMap = new Map<string, number>();
  let seq = 0;
  for (const realm of GAME_REALMS) {
    for (const set of realm.sets) {
      for (const q of set.questions) {
        allQuestionOrderMap.set(q.id, seq);
        seq += 1;
      }
    }
  }

  const authoredRealms = GAME_REALMS.filter(isAuthoredAxis);
  const totalPreparedSets = GAME_REALMS.reduce((sum, r) => sum + r.sets.length, 0);

  if (authoredRealms.length === 0) {
    if (requireContent) {
      console.error('No authored v19.1 axes found (--require-content active).');
      process.exit(1);
    }
    console.log(
      `v19.1 Skeleton Check: ${GAME_REALMS.length} axes, ${totalPreparedSets} prepared empty pulses (0 authored questions), ${totalErrors} error(s), ${totalWarnings} warning(s).`
    );
    if (totalErrors > 0) {
      process.exit(1);
    }
    return;
  }

  const seenPromptsGlobal = new Map<string, string>();
  for (const realm of authoredRealms) {
    const { errors, warnings } = validateAuthoredAxis(
      realm,
      allQuestionOrderMap,
      seenPromptsGlobal,
      strictV19Cli
    );
    const totalQ = realm.sets.reduce((acc, s) => acc + s.questions.length, 0);
    console.log(
      `Checked ${realm.id} (${realm.title}): ${realm.sets.length} pulses, ${totalQ} questions (${errors.length} error(s), ${warnings.length} warning(s)).`
    );
    for (const e of errors) {
      console.error(`  ERROR ${e}`);
    }
    if (strictV19Cli || errors.length > 0) {
      for (const w of warnings.slice(0, 10)) {
        console.warn(`  WARN  ${w}`);
      }
    }
    totalErrors += errors.length;
    totalWarnings += warnings.length;
  }

  console.log(
    `\nQA Summary (v20.0${strictV19Cli ? ' --strict-v19' : ''}): ${authoredRealms.length}/${GAME_REALMS.length} authored axis(es), ${totalPreparedSets} total pulses, ${totalErrors} error(s), ${totalWarnings} warning(s).`
  );
  if (totalErrors > 0) {
    process.exit(1);
  }
}

main();
