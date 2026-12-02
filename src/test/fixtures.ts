import { GAME_REALMS } from '../data/gameData';
import type {
  GameQuestion,
  GameRealm,
  OptionToneTag,
  QuestionInteractionKind,
  QuestionOption,
} from '../data/types';

const OPTION_MARKERS: Record<string, string> = {
  o1: 'أ',
  o2: 'ب',
  o3: 'ج',
  o4: 'د',
  o5: 'هـ',
};

function makeOpt(
  id: string,
  label: string,
  toneTag: OptionToneTag,
  options?: {
    isHardBoundary?: boolean;
    reflection?: string;
    partnerTip?: string;
  }
): QuestionOption {
  return {
    id,
    label,
    marker: OPTION_MARKERS[id] ?? id,
    toneTag,
    isHardBoundary: options?.isHardBoundary ?? toneTag === 'boundary',
    reflection:
      options?.reflection ??
      `هذه الإشارة تكشف دفء إحساسكِ حول «${label}» وتمنح اللحظة إيقاعاً صادقاً ومطمئناً.`,
    partnerTip:
      options?.partnerTip ??
      `اقترب بهدوء واستمع لإيقاع تنفّسها عند «${label}» وامنحها طمأنينة واضحة قبل أي خطوة تالية.`,
  };
}

function makeChoiceQ(
  id: string,
  prompt: string,
  extra?: Partial<GameQuestion>
): GameQuestion {
  return {
    id,
    prompt,
    interactionKind: 'choice',
    choiceVariant: extra?.choiceVariant,
    gentleLeadIn:
      extra?.gentleLeadIn ?? 'خذَا نفساً عميقاً في ضوءٍ خافت ودعا الصدق يقود اللحظة بهدوء.',
    languageLadderTier: extra?.languageLadderTier ?? 2,
    allowMultiple: extra?.allowMultiple ?? false,
    minSelect: extra?.minSelect ?? 1,
    maxSelect: extra?.maxSelect,
    tonightMicroDare: extra?.tonightMicroDare,
    isPartnerGreenlight: extra?.isPartnerGreenlight,
    followUpToQuestionId: extra?.followUpToQuestionId,
    threadTopicTag: extra?.threadTopicTag,
    options: extra?.options ?? [
      makeOpt('o1', 'أشعر بالأمان عندما يبدأ بتمهيد هادئ ولمسة مطمئنة على يدي', 'safety'),
      makeOpt('o2', 'أحب أن يهمس لي في أذني بنبرة دافئة تذيب التردد وتقرّبني منه', 'desire'),
      makeOpt('o3', 'تجذبني النظرات الصادقة قبل أي خطوة حميمية بيننا الليلة', 'emotional'),
      makeOpt('o4', 'أحتاج خطوة بطيئة وتدرّجاً صبوراً حتى أستعد تماماً للاستسلام', 'hesitation', {
        isHardBoundary: false,
      }),
      makeOpt('o5', 'أفضّل التوقف هنا الليلة واحتواء هذا الموضع بالطمأنينة فقط', 'boundary', {
        isHardBoundary: true,
      }),
    ],
  };
}

function makeScaleQ(id: string, prompt: string): GameQuestion {
  return {
    id,
    prompt,
    interactionKind: 'scale',
    gentleLeadIn: 'قس درجة الدفء أو الرغبة في جسدكِ الآن بكل صدق وراحة.',
    languageLadderTier: 2,
    allowMultiple: false,
    minSelect: 1,
    maxSelect: 1,
    options: [
      makeOpt('o1', 'هدوء وسكون تام يحتاج احتواءً ولطفاً فقط دون تعجيل', 'safety'),
      makeOpt('o2', 'دفء خفيف وفضول صامت ينتظر همسة مطمئنة للانطلاق', 'hesitation', {
        isHardBoundary: false,
      }),
      makeOpt('o3', 'انفتاح لطيف واستعداد هادئ لاستكشاف اللحظة بتدرّج', 'curiosity'),
      makeOpt('o4', 'انجذاب واضح ولهفة حسية تتسارع مع قرب أنفاسه مني', 'sensory'),
      makeOpt('o5', 'اشتعال كامل وشغف متّقد يطلب القرب الفوري بلا تردد', 'desire'),
    ],
  };
}

function makeBinaryTriageQ(id: string, prompt: string): GameQuestion {
  return {
    id,
    prompt,
    interactionKind: 'binary-triage',
    gentleLeadIn: 'اختاري القطب الأقرب لإحساسكِ في هذه الثانية تحديداً.',
    languageLadderTier: 2,
    allowMultiple: false,
    minSelect: 1,
    maxSelect: 1,
    options: [
      makeOpt('o1', 'أشتهيه بقوة وأحب أن يبدأ به معي قريباً جداً', 'desire'),
      makeOpt('o2', 'أميل إليه لكن بتمهيد بطيء ودفء صبور يسبق كل شيء', 'hesitation', {
        isHardBoundary: false,
      }),
      makeOpt('o3', 'ليس الليلة — نؤجله لوقت آخر أكون فيه أكثر جاهزية', 'boundary', {
        isHardBoundary: true,
      }),
    ],
  };
}

function makePriorityRankQ(id: string, prompt: string): GameQuestion {
  return {
    id,
    prompt,
    interactionKind: 'priority-rank',
    gentleLeadIn: 'حدّدي أهم مفتاحين يشعلان استجابتكِ بالترتيب.',
    languageLadderTier: 3,
    allowMultiple: true,
    minSelect: 2,
    maxSelect: 2,
    options: [
      makeOpt('o1', 'الهمس الدافئ القريب من الأذن قبل أي لمسة جسدية مباشرة', 'sensory'),
      makeOpt('o2', 'الإضاءة الخافتة التي تخفّف الحرج وتترك الحواس تقود المشهد', 'visual'),
      makeOpt('o3', 'الأمان الواضح بأن إيقاعي محفوظ ولكل إشارة مني احترام كامل', 'safety'),
      makeOpt('o4', 'قبضته الحانية على الخصر مع إيقاع بطيء متصاعد يجمعنا', 'somatic'),
    ],
  };
}

export function createSampleRealms(): GameRealm[] {
  const byAxisAndSet: Record<string, GameQuestion[]> = {
    a01s1: [
      makeChoiceQ(
        'a01s1q1',
        'حين تخفت الإضاءة ويهمس زوجكِ: «أريدكِ أن تشعري بالأمان التام بين يديّ» أي أثر يتركه ذلك في داخلكِ؟',
        {
          choiceVariant: 'spoken-confession',
          isPartnerGreenlight: true,
          tonightMicroDare: 'الليلة قبل النوم ضعي يده على قلبكِ واهمسي له بما يريحكِ فوراً.',
          languageLadderTier: 1,
        }
      ),
      makeScaleQ(
        'a01s1q2',
        'ما درجة استعدادكِ الآن لكسر الصمت الداخلي والحديث بصراحة دافئة عمّا يريح جسدكِ؟'
      ),
      makeBinaryTriageQ(
        'a01s1q3',
        'إذا طلب زوجكِ سماع رأيكِ الصريح حول ما يذيب توتركِ أول الليل فماذا تفضّلين؟'
      ),
    ],
    a01s2: [
      makeChoiceQ(
        'a01s2q1',
        'في بداية التقارب الليلي، أي تفاصيل التمهيد الحسي تمنح جسدكِ إشارة استرخاء عميقة؟',
        { allowMultiple: true, minSelect: 1, maxSelect: 2, languageLadderTier: 2 }
      ),
      makePriorityRankQ(
        'a01s2q2',
        'لو رتّبتِ أولويّتين للتمهيد الليلة قبل أي خطوة أعمق فما هما؟'
      ),
    ],
    a01s3: [
      makeChoiceQ(
        'a01s3q1',
        'كيف تصفين الجملة التي تكسر خجلكِ تماماً عندما يهمس بها بصوتٍ خافت قريب من أذنكِ؟',
        { languageLadderTier: 3, tonightMicroDare: 'اهمسي له بجملة دافئة في أذنه الليلة قبل أن يطفئ الضوء.' }
      ),
    ],
    a01s4: [
      makeChoiceQ(
        'a01s4q1',
        'استكمالاً لشعور الأمان الأول، ما التفاصيل الدقيقة التي تضاعف رغبتكِ عندما تلتقي نظراتكما في الظلام؟',
        { followUpToQuestionId: 'a01s1q1', languageLadderTier: 3 }
      ),
    ],
    a01s5: [
      makeChoiceQ(
        'a01s5q1',
        'في لحظة الصفاء التام بينكما، أي عهدٍ دافئ تحبين أن تبدآ به ليلتكما الآن؟',
        {
          choiceVariant: 'erotic-split',
          languageLadderTier: 3,
          tonightMicroDare: 'اقتربي منه وعانقيه بصمتٍ لثوانٍ حتى يتوحّد إيقاع أنفاسكما.',
        }
      ),
    ],
    a02s1: [
      makeChoiceQ(
        'a02s1q1',
        'بعد يومٍ مزدحم بالتفاصيل، كيف يسهل عليكِ الانتقال من ضجيج النهار إلى دفء الغرفة؟',
        { languageLadderTier: 1 }
      ),
      makeScaleQ(
        'a02s1q2',
        'كم تحتاجين من الهدوء والاحتواء غير المستعجل لتشعري بأن عقلكِ قد فرغ لليلة؟'
      ),
    ],
    a02s2: [
      makeChoiceQ(
        'a02s2q1',
        'أي لمسة هادئة تطمئنكِ أن هذه الليلة خالية من أي استعجال أو ضغط؟',
        { languageLadderTier: 2 }
      ),
      makeChoiceQ(
        'a02s2q2',
        'حين يلتفت إلى راحتكِ الجسدية أولاً، ما أسرع إشارة تمنحكِ الاسترخاء التام؟',
        { languageLadderTier: 2 }
      ),
    ],
    a03s1: [
      makeChoiceQ(
        'a03s1q1',
        'ما الإشارة التي تجعلكِ واثقة تماماً أن كلمة تريّث واحدة توقف كل شيء بالحب فوراً؟',
        {
          isPartnerGreenlight: true,
          languageLadderTier: 1,
          options: [
            makeOpt('o1', 'أثق أن توقّفه الفوري واحتضانه لي بابتسامة يحفظ كل أماني', 'safety'),
            makeOpt('o2', 'أحب أن نتفق على إشارة لمس واضحة تبطئ الإيقاع بلطف شديد', 'emotional'),
            makeOpt('o3', 'أشعر براحة حين يؤكد لي بصوته أن راحتي تسبق أي رغبة أخرى', 'curiosity'),
            makeOpt('o4', 'أحتاج وقتاً إضافياً لاختبار هذا الأمان في كل مرة بهدوء', 'hesitation', {
              isHardBoundary: false,
            }),
            makeOpt('o5', 'أتوقف تماماً عند أي ضغط مفاجئ وأفضل احتضاناً صامتاً فقط', 'boundary', {
              isHardBoundary: true,
            }),
          ],
        }
      ),
      makeChoiceQ(
        'a03s1q2',
        'كيف تحبين أن نرسّخ الشعور بالأمان والقبول الكامل قبل أي تقارب أعمق؟',
        { languageLadderTier: 1 }
      ),
    ],
    a05s1: [
      makeChoiceQ(
        'a05s1q1',
        'متى تلاحظين أن موجتكِ الداخلية تبدأ في الارتفاع بشكل تلقائي تجاه قربه؟',
        { languageLadderTier: 2 }
      ),
    ],
    a07s1: [
      makeChoiceQ(
        'a07s1q1',
        'أي أسلوب مداعبة هادئة يوقظ شوقكِ حين يبدأ اليوم بنعومة خاصة؟',
        { languageLadderTier: 2 }
      ),
    ],
    a12s1: [
      makeChoiceQ(
        'a12s1q1',
        'حين يهمس بنبرة واثقة وعميقة، ما تأثير الصوت الدافئ على تذويب توتركِ؟',
        { languageLadderTier: 3 }
      ),
    ],
    a14s1: [
      makeChoiceQ(
        'a14s1q1',
        'عند الانتقال للمداعبة الدقيقة والزيت الدافئ، كيف تحبين أن تكون سرعة يده وإيقاعه؟',
        {
          languageLadderTier: 3,
          options: [
            makeOpt('o1', 'أفضل أن يظل الإيقاع خارجياً ناعماً دون أي انتقال داخلي الآن', 'boundary', {
              isHardBoundary: true,
            }),
            makeOpt('o2', 'أحب أن يبدأ بدفء سطحي دائري يشتد تدريجياً حسب ارتخائي', 'desire'),
            makeOpt('o3', 'أميل لأن يتوقف لحظة ويسألني بنظرة عينه إن كنت جاهزة', 'safety'),
            makeOpt('o4', 'أحتاج همسة مطمئنة مع لمسة بطيئة للغاية لتذويب التردد', 'hesitation', {
              isHardBoundary: false,
            }),
            makeOpt('o5', 'أستجيب أسرع عندما يمزج التدفئة باللمس الناعم على طول الخصر', 'somatic'),
          ],
        }
      ),
    ],
    a17s1: [
      makeChoiceQ(
        'a17s1q1',
        'في المراحل العميقة من القرب، كيف يبدو توازنكِ بين الاسترخاء التام وملاحقة الموجة؟',
        { languageLadderTier: 4 }
      ),
    ],
  };

  return GAME_REALMS.map((realm) => ({
    ...realm,
    sets: realm.sets.map((set) => ({
      ...set,
      questions: byAxisAndSet[set.id] ?? [],
    })),
  }));
}

export function getInteractionKindsPresent(realms: GameRealm[]): Set<QuestionInteractionKind> {
  const kinds = new Set<QuestionInteractionKind>();
  for (const r of realms) {
    for (const s of r.sets) {
      for (const q of s.questions) {
        kinds.add(q.interactionKind ?? 'choice');
      }
    }
  }
  return kinds;
}
