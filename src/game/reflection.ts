import type {
  GameQuestion,
  GameRealm,
  OptionToneTag,
  PredictionAlignmentLevel,
  QuestionOption,
  QuestionSet,
  ScopedBoundaryKind,
} from '../data/types';
import {
  DEFAULT_REALM_INSIGHT_PROFILE,
  PARTNER_REALM_INSIGHTS,
  REALM_INSIGHT_PROFILES,
} from '../data/realmInsights';
import {
  TONE_PRIORITY_ORDER,
  evaluatePredictionAlignment,
  hasHardBoundarySelection,
  resolveDominantToneTag,
  toArabicDigits,
} from './engine';

export interface PredictionComparisonSummary {
  alignment: PredictionAlignmentLevel;
  badgeLabel: string;
  guessedEcho: string;
  guessedOptions: QuestionOption[];
  detailText: string;
  isPartnerView: boolean;
}

export interface AnswerQissasa {
  confirmationBadge: string;
  headline: string;
  choiceEcho: string;
  selectedOptions: QuestionOption[];
  diagnosticText: string;
  whisperCue?: string;
  tierLabel?: string;
  realmTitle: string;
  setTitle: string;
  questionNumber: number;
  dominantTone?: OptionToneTag;
  isHardBoundary?: boolean;
  scopedBoundary?: ScopedBoundaryKind;
  hasPartnerBehaviorDriver?: boolean;
  hasRevisableBoundary?: boolean;
  isAutonomousDesire?: boolean;
  partnerTip?: string;
  tonightMicroDare?: string;
  predictionComparison?: PredictionComparisonSummary;
}

const MULTI_HEADLINE_VARIANTS = [
  'أطياف متناغمة من اختياركِ',
  'تقاطع صادق للتفاصيل',
  'صورة متكاملة لإحساسكِ',
  'ملامح مترابطة لراحتكِ',
];

const SINGLE_HEADLINE_VARIANTS = [
  'نقطة ارتكاز واضحة',
  'تحديد دقيق لما يريحكِ',
  'اختيار صريح وهادئ',
  'علامة مميزة في المسار',
];

const CONFIRMATION_BADGES = [
  'بصمة صراحة · حُفظت في السجل',
  'اختيار مؤكّد · همسة خاصة',
  'أُضيفت إجابتكِ إلى السجل',
];

const PARTNER_CONFIRMATION_BADGES = [
  'اختيار محفوظ في السجل',
  'قراءة خاصة · اختيار الشريكة',
  'توثيق صريح لاختيارها',
];

const PARTNER_SINGLE_HEADLINES = [
  'توجّه واضح ومحدّد',
  'اختيار صريح وهادئ',
  'نقطة ارتكاز واضحة',
  'إشارة دقيقة لذوقها',
];

const PARTNER_MULTI_HEADLINES = [
  'زوايا متناغمة في اختيارها',
  'تعدّد معبّر عن تفاصيلها',
  'صورة متكاملة لتفضيلها',
  'ملامح مترابطة لإحساسها',
];

function getTierIndex(set: QuestionSet): 0 | 1 | 2 | 3 | 4 {
  if (set.id.endsWith('-set-5') || /s5$/i.test(set.id) || set.indexLabel === '٠٥') return 4;
  if (set.id.endsWith('-set-4') || /s4$/i.test(set.id) || set.indexLabel === '٠٤') return 3;
  if (set.id.endsWith('-set-3') || /s3$/i.test(set.id) || set.indexLabel === '٠٣') return 2;
  if (set.id.endsWith('-set-2') || /s2$/i.test(set.id) || set.indexLabel === '٠٢') return 1;
  return 0;
}

function getOptionSafetyRank(opt: QuestionOption): number {
  if (opt.isHardBoundary === true) {
    return opt.scopedBoundary === 'outer-only' ? -2 : -3;
  }
  if (opt.boundaryDriver === 'partner_behavior') {
    return -1;
  }
  const rank = opt.toneTag ? TONE_PRIORITY_ORDER.indexOf(opt.toneTag) : -1;
  return rank === -1 ? 99 : rank;
}

export function sortSelectedBySafetyPriority(selectedOptions: QuestionOption[]): QuestionOption[] {
  return [...selectedOptions].sort((a, b) => getOptionSafetyRank(a) - getOptionSafetyRank(b));
}

function summarizeChoices(selectedOptions: QuestionOption[]): string {
  if (selectedOptions.length === 0) return '';
  if (selectedOptions.length === 1) {
    return `«${selectedOptions[0].label}»`;
  }
  if (selectedOptions.length === 2) {
    return `«${selectedOptions[0].label}» و«${selectedOptions[1].label}»`;
  }
  const remaining = selectedOptions.length - 1;
  const remainderLabel =
    remaining === 2
      ? 'خيارين آخرين'
      : remaining <= 10
        ? `${toArabicDigits(remaining)} خيارات أخرى`
        : `${toArabicDigits(remaining)} خياراً آخر`;
  return `«${selectedOptions[0].label}» مع ${remainderLabel}`;
}

function buildTierQuestionNuance({
  realm,
  tierIndex,
  questionNumber,
  choiceEcho,
  isPartnerView,
  displayPartner,
}: {
  realm: GameRealm;
  tierIndex: 0 | 1 | 2 | 3 | 4;
  questionNumber: number;
  choiceEcho: string;
  isPartnerView: boolean;
  displayPartner: string;
}): string {
  if (isPartnerView) {
    if (tierIndex === 0) {
      if (questionNumber === 2) {
        return `في هذا السؤال الثاني من «${realm.title}»، يوضح تمركز اختيار ${displayPartner} حول ${choiceEcho} مساحة الانسجام الأساسية لديها.`;
      }
      if (questionNumber >= 3) {
        return `ختامها بـ ${choiceEcho} يثبّت الأولوية الهادئة التي تمنحها الأمان في «${realm.title}».`;
      }
      return '';
    }
    if (tierIndex === 1) {
      if (questionNumber === 1) {
        return `الانتقال للغمر الحسي مع ${choiceEcho} يُظهر صراحة أوضح لدى ${displayPartner} حول ما يوقظ حواسها.`;
      }
      if (questionNumber === 2) {
        return `تحديد ${choiceEcho} في العمق يترجم ما تنتظره ${displayPartner} عملياً داخل «${realm.title}».`;
      }
      return `بهذا التوجّه الحاسم (${choiceEcho})، تضع ${displayPartner} خلاصة صريحة لتفضيلاتها الحسية.`;
    }
    if (tierIndex >= 3) {
      return `تثبيت ${choiceEcho} في هذه المحطة المتقدمة يمثّل خلاصة شغفها وثقتها بمشاركتك هذه الزاوية الخاصة من «${realm.title}».`;
    }
    if (questionNumber === 1) {
      return `في هذا التصعيد الصريح، يحمل اختيار ${displayPartner} (${choiceEcho}) رسالة مباشرة تتجاوز التلميح وتستحق الإصغاء الدافئ.`;
    }
    if (questionNumber === 2) {
      return `تركيز ${displayPartner} على ${choiceEcho} هنا يكشف أدق تفاصيل راحتها وجرأتها في آن واحد.`;
    }
    return `تثبيت ${choiceEcho} في الختام يمثّل خلاصة ثقتها بمشاركتك هذه الزاوية الخاصة من «${realm.title}».`;
  }

  // Wife perspective
  if (tierIndex === 0) {
    if (questionNumber === 2) {
      return `تحديدكِ لـ ${choiceEcho} هنا يفتح دفء جسدكِ ويبرز ما تطمئن إليه أنفاسكِ أولاً.`;
    }
    if (questionNumber >= 3) {
      return `استقراركِ عند ${choiceEcho} يذيب بقايا التوتّر ويهيّئ اللحظة لما هو أدفأ في «${realm.title}».`;
    }
    return '';
  }
  if (tierIndex === 1) {
    if (questionNumber === 1) {
      return `في الغمر الحسي، يمنح اختياركِ ${choiceEcho} إشارة دافئة توقظ حواسكِ وتترك لزوجكِ خيط الاقتراب الصحيح.`;
    }
    if (questionNumber === 2) {
      return `وقوفكِ عند ${choiceEcho} هنا يترجم إحساس جسدكِ إلى رسالةٍ صريحة تزيد شوقه الليلة.`;
    }
    return `حسمكِ على ${choiceEcho} يرسّخ شرارتكِ الخاصة ويمنحه مفتاح إشعالكِ في «${realm.title}».`;
  }
  if (tierIndex >= 3) {
    return `بوحكِ الصريح بـ (${choiceEcho}) يربط خيوطكِ السابقة بجرأة الليلة ويترك في الغرفة وعداً مشتعلاً ينتظر لقاءكما.`;
  }
  if (questionNumber === 1) {
    return `بكسر حاجز الصمت هنا، يفتح اختياركِ (${choiceEcho}) شهيّة الصراحة ويقرّبه من أدق ما يسرق أنفاسكِ.`;
  }
  if (questionNumber === 2) {
    return `التفاف إجابتكِ حول ${choiceEcho} يلتقط أسرع مفتاحٍ لارتخاء جسدكِ وتصاعد نبضكِ.`;
  }
  return `بهذا الاعتراف الدافئ (${choiceEcho})، توثّقين بجرأة وثقة ما يشتهيه قلبكِ وجسدكِ في «${realm.title}».`;
}

function buildWhisperCue({
  realm,
  tierIndex,
  questionNumber,
  isPartnerView,
  displayPartner,
}: {
  realm: GameRealm;
  tierIndex: 0 | 1 | 2 | 3 | 4;
  questionNumber: number;
  isPartnerView: boolean;
  displayPartner: string;
}): string {
  if (isPartnerView) {
    const cues = [
      `خيط حوار لليلة: اسأل ${displayPartner} بلطف عمّا يميّز هذا الاختيار في «${realm.title}».`,
      `مبادرة دافئة: شاركها ملاحظة مطمئنة تؤكد احترامك وتقديرك لهذا التفضيل.`,
      `خطوة قريبة: اختر تفصيلاً واحداً من إجابتها وابدأ به في أمسيتكما القادمة.`,
    ];
    return cues[(realm.order + tierIndex + questionNumber) % cues.length];
  }
  const wifeCues = [
    `همسة حوار: حين يهدأ البيت الليلة، اهمسي له بالسبب الحقيقي وراء هذا الإحساس في «${realm.title}».`,
    `لحظة صدق: هذا الشعور جزءٌ حيّ منكِ اليوم، وله حريته أن يهدأ أو يشتعل متى أردتِ.`,
    `خيط تقارب: يمكنكِ أخذ هذه الهمسة مباشرةً إلى حديثكما الخاص لتفتحي باب الليلة على طريقتكِ.`,
  ];
  return wifeCues[(realm.order + tierIndex + questionNumber) % wifeCues.length];
}

/**
 * تبني مضمون القصاصة الفنية الوصفية والتشخيصية بعد إجابة كل سؤال،
 * مع تكييف كامل لصيغة الخطاب بين نسخة الزوجة (تفاعلي) ونسخة الزوج (قراءة اختياراتها)،
 * وتنويع دقيق حسب مستوى الجرأة وترتيب السؤال واختيارات المستخدم.
 */
export function buildAnswerQissasa({
  realm,
  set,
  question,
  questionNumber,
  selectedIds,
  guessedOptionIds,
  isPartnerView = false,
  partnerName = 'الشريكة',
}: {
  realm: GameRealm;
  set: QuestionSet;
  question: GameQuestion;
  questionNumber: number;
  selectedIds: string[];
  guessedOptionIds?: string[];
  isPartnerView?: boolean;
  partnerName?: string;
}): AnswerQissasa {
  const selectedOptions = question.options.filter((opt) => selectedIds.includes(opt.id));
  const profile = REALM_INSIGHT_PROFILES[realm.id] ?? DEFAULT_REALM_INSIGHT_PROFILE;
  const isMulti = selectedOptions.length > 1;
  const displayPartner = partnerName.trim() || 'الشريكة';
  const tierIndex = getTierIndex(set);
  const choiceEcho = summarizeChoices(selectedOptions);

  const badgePool = isPartnerView ? PARTNER_CONFIRMATION_BADGES : CONFIRMATION_BADGES;
  const badgeIndex = (questionNumber + selectedOptions.length + tierIndex) % badgePool.length;
  const confirmationBadge = isPartnerView
    ? `${badgePool[badgeIndex]} · ${displayPartner}`
    : badgePool[badgeIndex];

  const primaryHeadline = isPartnerView
    ? isMulti
      ? PARTNER_MULTI_HEADLINES[tierIndex % PARTNER_MULTI_HEADLINES.length]
      : PARTNER_SINGLE_HEADLINES[tierIndex % PARTNER_SINGLE_HEADLINES.length]
    : isMulti
      ? profile.headlineMulti
      : profile.headlineSingle;

  const variantPool = isPartnerView
    ? isMulti
      ? PARTNER_MULTI_HEADLINES
      : PARTNER_SINGLE_HEADLINES
    : isMulti
      ? MULTI_HEADLINE_VARIANTS
      : SINGLE_HEADLINE_VARIANTS;

  const headline =
    questionNumber <= 1 && tierIndex === 0
      ? primaryHeadline
      : variantPool[(questionNumber + tierIndex * 2 + realm.order) % variantPool.length] ??
        primaryHeadline;

  const prioritizedOptions = sortSelectedBySafetyPriority(selectedOptions);
  const dominantTone = resolveDominantToneTag(selectedOptions);
  const isHardBoundary = hasHardBoundarySelection(selectedOptions);
  const hasPartnerBehaviorDriver = selectedOptions.some(
    (opt) => opt.boundaryDriver === 'partner_behavior'
  );
  const hasRevisableBoundary =
    !isHardBoundary && selectedOptions.some((opt) => opt.revisable === true);
  const isAutonomousDesire = question.isAutonomousDesire === true;
  const resolvedScopedBoundary: ScopedBoundaryKind | undefined = isHardBoundary
    ? selectedOptions.some((opt) => opt.isHardBoundary === true && opt.scopedBoundary !== 'outer-only')
      ? 'full-stop'
      : 'outer-only'
    : undefined;
  const customReflections = prioritizedOptions
    .map((opt) => opt.reflection?.trim())
    .filter((text): text is string => Boolean(text));
  const questionClosing = question.closingNote?.trim();

  const partnerTips = prioritizedOptions
    .map((opt) => opt.partnerTip?.trim())
    .filter((text): text is string => Boolean(text));
  const partnerBehaviorTip = prioritizedOptions
    .find((opt) => opt.boundaryDriver === 'partner_behavior' && opt.partnerTip?.trim())
    ?.partnerTip?.trim();
  const basePartnerTip = isPartnerView
    ? partnerTips[0] ??
      (isHardBoundary
        ? resolvedScopedBoundary === 'outer-only'
          ? `تشتهي ${displayPartner} المداعبة الخارجية والزيت واللسان حول الردفين والحافة، لكن الدخول خطّ أحمر يُحترم تماماً.`
          : `حدّ أمان حقيقي صرّحت به ${displayPartner}؛ توقّف باحتواء هادئ وطمأنينة فورية دون أي ضغط.`
        : hasPartnerBehaviorDriver
          ? `إشارة مهمّة عن إيقاعك مع ${displayPartner}؛ تخلَّ عن التسرّع والمفاجأة واملك ليلتها بالبطء والتمهيد الطويل أولاً.`
          : dominantTone === 'hesitation'
            ? `تردّد ${displayPartner} هنا سرّ دافئ؛ لا تستعجل الخطوة، وامنحها تمهيداً صبوراً يرفع أمانها.`
            : undefined)
    : undefined;
  const resolvedPartnerTip =
    isPartnerView &&
    hasPartnerBehaviorDriver &&
    basePartnerTip &&
    partnerBehaviorTip &&
    basePartnerTip !== partnerBehaviorTip
      ? `${basePartnerTip} ${partnerBehaviorTip}`
      : basePartnerTip;

  let diagnosticText: string;
  if (isPartnerView && resolvedPartnerTip) {
    diagnosticText = resolvedPartnerTip;
  } else if (!isPartnerView && customReflections.length > 0) {
    diagnosticText =
      customReflections.length === 1
        ? customReflections[0]
        : customReflections.slice(0, 2).join(' ');
  } else if (questionClosing && !isPartnerView) {
    diagnosticText = questionClosing;
  } else {
    let baseText: string;
    if (isPartnerView) {
      const partnerProfile = PARTNER_REALM_INSIGHTS[realm.id];
      if (partnerProfile) {
        baseText =
          selectedOptions.length >= 3
            ? partnerProfile.broad
            : selectedOptions.length === 2
              ? partnerProfile.multi
              : partnerProfile.single;
      } else if (selectedOptions.length >= 3) {
        baseText = `تعدّد إشارات ${displayPartner} يرسم صورة متكاملة وصريحة تساعد على فهم تفضيلاتها بشكل أعمق.`;
      } else if (selectedOptions.length === 2) {
        baseText = `جمع ${displayPartner} بين هذين الخيارين يضيف عمقاً وتوازناً يكشف أكثر من جانب من إحساسها الصادق.`;
      } else {
        baseText = `يعكس اختيار ${displayPartner} توجهاً واضحاً ووعياً لطيفاً بما يناسب شعورها في هذه اللحظة.`;
      }
    } else if (selectedOptions.length >= 3) {
      baseText = profile.multiBroad;
    } else if (selectedOptions.length === 2) {
      baseText = profile.multiLayered;
    } else {
      baseText = profile.singleFocused;
    }

    const nuance = buildTierQuestionNuance({
      realm,
      tierIndex,
      questionNumber,
      choiceEcho: choiceEcho || 'هذا التوجّه',
      isPartnerView,
      displayPartner,
    });

    if (tierIndex === 0 && questionNumber <= 1) {
      diagnosticText = baseText;
    } else if (nuance) {
      diagnosticText = tierIndex === 2 ? nuance : `${baseText} ${nuance}`;
    } else {
      diagnosticText = baseText;
    }
  }

  const whisperCue = buildWhisperCue({
    realm,
    tierIndex,
    questionNumber,
    isPartnerView,
    displayPartner,
  });

  const suppressDareForSafety = isHardBoundary || hasPartnerBehaviorDriver;
  const resolvedMicroDare =
    !suppressDareForSafety && question.tonightMicroDare?.trim()
      ? question.tonightMicroDare.trim()
      : undefined;

  const guessedOptions =
    Array.isArray(guessedOptionIds) && guessedOptionIds.length > 0
      ? question.options.filter((opt) => guessedOptionIds.includes(opt.id))
      : [];
  const alignment =
    guessedOptions.length > 0 && selectedOptions.length > 0
      ? evaluatePredictionAlignment(
          selectedOptions.map((o) => o.id),
          guessedOptions.map((o) => o.id)
        )
      : null;

  let predictionComparison: PredictionComparisonSummary | undefined;
  if (alignment) {
    const guessedEcho = summarizeChoices(guessedOptions);
    const badgeLabel =
      alignment === 'exact'
        ? 'تطابق تام'
        : alignment === 'partial'
          ? 'تقارب جميل'
          : 'اكتشاف جديد';
    const detailText = isPartnerView
      ? alignment === 'exact'
        ? `قرأتَ إحساس ${displayPartner} بدقة كاملة في هذا السؤال.`
        : alignment === 'partial'
          ? `التقت توقعاتك مع جزء من اختيار ${displayPartner}، وتبقى هذه المساحة المشتركة نقطة قوة.`
          : `اختيار ${displayPartner} حمل زاوية جديدة لم تكن في الحسبان — فرصة دافئة لاكتشاف أعمق.`
      : alignment === 'exact'
        ? `توقّع الشريك اختياركِ بدقة تامة في هذا السؤال.`
        : alignment === 'partial'
          ? `اقترب توقّع الشريك من اختياركِ مع تفصيل إضافي يفتح باب الحديث بينكما.`
          : `فاجأتِ توقّع الشريك باختيار مختلف — لفتة تستحق مشاركة سببها الليلة.`;

    predictionComparison = {
      alignment,
      badgeLabel,
      guessedEcho,
      guessedOptions,
      detailText,
      isPartnerView,
    };
  }

  return {
    confirmationBadge,
    headline,
    choiceEcho,
    selectedOptions,
    diagnosticText,
    whisperCue,
    tierLabel: set.title,
    realmTitle: realm.title,
    setTitle: set.title,
    questionNumber,
    ...(dominantTone ? { dominantTone } : {}),
    ...(isHardBoundary ? { isHardBoundary: true } : {}),
    ...(resolvedScopedBoundary ? { scopedBoundary: resolvedScopedBoundary } : {}),
    ...(hasPartnerBehaviorDriver ? { hasPartnerBehaviorDriver: true } : {}),
    ...(hasRevisableBoundary ? { hasRevisableBoundary: true } : {}),
    ...(isAutonomousDesire ? { isAutonomousDesire: true } : {}),
    ...(resolvedPartnerTip ? { partnerTip: resolvedPartnerTip } : {}),
    ...(resolvedMicroDare ? { tonightMicroDare: resolvedMicroDare } : {}),
    ...(predictionComparison ? { predictionComparison } : {}),
  };
}
