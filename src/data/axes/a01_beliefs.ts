import type {
  BoundaryDriver,
  GameQuestion,
  GameRealm,
  OptionToneTag,
  QuestionInteractionKind,
  QuestionOption,
  QuestionSet,
  ScopedBoundaryKind,
} from '../types';
import { PULSE_BLUEPRINTS } from './axisSkeletonBuilder';

export const A01_REALM_ID = 'a01';

const MARKERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'] as const;

interface OptDraft {
  label: string;
  toneTag: OptionToneTag;
  isHardBoundary?: boolean;
  boundaryDriver?: BoundaryDriver;
  revisable?: boolean;
  scopedBoundary?: ScopedBoundaryKind;
  reflection: string;
  partnerTip: string;
}

function buildOptions(drafts: OptDraft[]): QuestionOption[] {
  return drafts.map((d, idx) => ({
    id: `o${idx + 1}`,
    marker: MARKERS[idx] ?? `${idx + 1}`,
    label: d.label,
    toneTag: d.toneTag,
    isHardBoundary: d.isHardBoundary ?? d.toneTag === 'boundary',
    ...(d.boundaryDriver ? { boundaryDriver: d.boundaryDriver } : {}),
    ...(d.revisable !== undefined ? { revisable: d.revisable } : {}),
    ...(d.scopedBoundary ? { scopedBoundary: d.scopedBoundary } : {}),
    reflection: d.reflection,
    partnerTip: d.partnerTip,
  }));
}

function makeQ(
  id: string,
  config: Omit<GameQuestion, 'id' | 'options' | 'interactionKind'> & {
    interactionKind: QuestionInteractionKind;
    options: OptDraft[];
  }
): GameQuestion {
  return {
    ...config,
    id,
    options: buildOptions(config.options),
  };
}

const A01_S1_QUESTIONS: GameQuestion[] = [
  makeQ('a01s1q1', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 1,
    isPartnerGreenlight: true,
    threadTopicTag: 'inherited-voice',
    gentleLeadIn: 'بينكما الليلة عتمة وسرير دافئ، ولا يوجد أحد يراقبكما غير أنفاسكما.',
    prompt:
      'في قمة الشهوة والدفا، يقرب زوجكِ من أذنكِ وأنفاسه الحارة تضرب رقبتكِ، ويقبض على مؤخرتكِ وهو يهمس بصوتٍ مبحوح: «بأحشر زبي في طيزكِ الليلة، وبألعق فتحتكِ لين تذوبين لي». قبل لا يشتغل عقلكِ، وش يضرب جسمكِ أول؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'social_taboo',
        label: 'وجهي يحمرّ من الخجل، بس طيزي يلين له وأحسّ كل حياءٍ قديم يذوب مع أنفاسه',
        reflection:
          'خجلكِ مع ارتخاء طيزكِ تحت أنفاسه يكشفان أن الرغبة سبقت صوت التحفّظ فيكِ.',
        partnerTip:
          'احمرار وجهها علامة إثارة وليس نفوراً، واصل الهمس الدافئ وثبّت يدك على خصرها دون عجلة.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'أنزل بلل حار من قدّام بدون ما أتحكم، وأحسّ بنبضٍ يضرب طيزي كأنه يطلبه',
        reflection:
          'بللكِ الأمامي ونبض طيزكِ يفضحان جوعاً حقيقياً طال كتمانه تحت قناع الوقار.',
        partnerTip:
          'استقبلت فحشك بجوعٍ صريح؛ طوّق خصرها بقوة وأخبرها في أذنها أن سريركما سركما وحده.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'partner_behavior',
        label: 'كلامه يولّعني من تحت، بس أخاف لو لِنت له يستعجل ويدفع بقوة بدون تهيئة',
        reflection:
          'جوعكِ مشتعل فعلاً، وما يمسككِ الآن هو فقط الخوف من تسرّعه قبل أن يرتخي جسمكِ.',
        partnerTip:
          'التسرّع هو ما يقفّلها الآن؛ التزم ببطءٍ صريح وأكّد لها أنك لن تخطو خطوة قبل إشارتها.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'outer-only',
        label: 'فحش صوته يجنّن فرجي، بس أبي يبقى لعقاً ولمساً على طيزي من برا بلا دخول',
        reflection:
          'اختياركِ اللعب الخارجي يحفظ راحتكِ ويفتح لكِ متعة اللسان واليد بلا أي ضغط دخول.',
        partnerTip:
          'تشتعل بالهمس واللعق مع رفض الإيلاج؛ التزم بسطح الطيز والحافة الخارجية واحترم سقفها بدقة.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'social_taboo',
        scopedBoundary: 'full-stop',
        label: 'تهبّ برودة تطفي كل شي فيني، وطيزي ينقبض ويرفض حتى أتخيل هالفكرة',
        reflection:
          'انقباض جسمكِ مسموع ومحترم، ولن يفرض عليكِ ما لا ترتاحين له في أي لحظة.',
        partnerTip:
          'حدّ صلب واضح؛ أوقف هذا المسار حالاً وضمّها بحنانٍ عادي يحفظ طمأنينتها بلا عتاب.',
      },
    ],
  }),

  makeQ('a01s1q2', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 1,
    isAutonomousDesire: true,
    threadTopicTag: 'solo-fantasy',
    prompt:
      'وأنتِ لحالكِ في الظلام مغمضة عيونكِ، تتخيلين رأس زبه الدافي يلامس فتحة طيزكِ ثم يضغط ويفتحها ببطءٍ وباحتكاكٍ يخليكِ تأنّين. في عزّ هالخيال، وش يسوي الصوت اللي يقول «عيب، حرام، ما يصير»؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'somatic',
        isHardBoundary: false,
        label: 'الصوت يوقفني ثانية، بس تخيّل دفء زبه يفتح فتحتي يخرّسه وأستسلم له كفاجرته',
        reflection:
          'تغلّب دفء الخيال على صوت التحذير يثبت أن جسدكِ يتوق لأن يعيش حريته معه.',
        partnerTip:
          'تتفتح في خيالها على جوعٍ صريح؛ غذّ هذا الخيال بهمّسك الواثق وببطءٍ يطرد ترددها.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'social_taboo',
        label: 'أقول لنفسي عادي عشان أبرّر خيالي، لكن فرجي يغرق بالبلل وأدوّر عذر يخليني أكمل',
        reflection:
          'محاولتكِ إيجاد عذرٍ بينما فرجكِ يغرق بالبلل تكشف شغفاً ينتظر إذنكِ الصريح.',
        partnerTip:
          'تصارع ذنب التربية رغم اشتعالها؛ بدّد هذا الثقل بعبارةٍ تطمئنها أن شغفها معك حلالٌ مبهج.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'أحسّ بنشوةٍ مجنونة تمسح كل شي، وكل نبضة في بظري وطيزي تحسّسني إنها لذتي',
        reflection:
          'سقوط كل صوتٍ ناقد أمام نبض بظركِ وطيزكِ يعلن أنكِ بدأتِ تمتلكين متعتكِ لنفسكِ.',
        partnerTip:
          'أعصابها تشتعل بملكيةٍ حقيقية للذتها؛ بادلها الفحش الحار وثبّت لها أن استمتاعها يجنّنك.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'moral_conviction',
        scopedBoundary: 'full-stop',
        label: 'صوت الضمير يغلبني ويخوّفني، فينقطع خيالي وطيزي ينقبض ويرفض يكمل',
        reflection:
          'تمسّككِ بما يريح ضميركِ هو خطكِ الصادق، وقناعتكِ مقدّمة دائماً على أي خيال.',
        partnerTip:
          'قناعة قلبية صلبة؛ احترم رفضها الكامل ولا تحاول إقناعها أو تكرار عرض الخيال عليها.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: false,
        revisable: true,
        label: 'يجيني فضول يربكني شوي، فأبعد كلام الناس وأركّز على إحساس جسمي مع دفء زبه',
        reflection:
          'إبعاد كلام الناس للتركيز على إحساس جسدكِ خطوةٌ ذكية تفصل صوتكِ عن ضجيجهم.',
        partnerTip:
          'الفضول بدأ يتقدم بهدوء؛ حافظ على تدرّجٍ متأنٍّ يترك لجسدها وقتاً لاختبار هذا الإحساس.',
      },
    ],
  }),

  makeQ('a01s1q3', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 1,
    threadTopicTag: 'taboo-dirty-talk',
    prompt:
      'طول عمركِ تسمعين كلام الحريم عن نيك الطيز ولعقه كأنه شي مهين يخوّف البنت. ولما يمسك زوجكِ خصركِ من الخلف، ويردّد هالكلام الفاحش في أذنكِ وهو يداعب فتحتكِ بأصابعه، وش يصير جواكِ؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'social_taboo',
        label: 'أحسّ بخجل يشعل وجهي، لكن الخجل ينقلب لإثارة تخليني أتمنى يزيد كلامه الفاحش',
        reflection:
          'تحوّل الخجل المحمرّ فوراً إلى شهوةٍ ساخنة يعني أن الخط الممنوع صار وقود إثارتكِ.',
        partnerTip:
          'خجلها يتغذى على كلامك الفاحش؛ تحدّث بثقةٍ مبحوحة واجعل نبرتك أدفأ كلما تفاعلت.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'outer-only',
        label: 'أسمع كلامه بفضول وفرجي يبتلّ، وأستمتع بيده على طيزي من برا بلا أي دخول',
        reflection:
          'إبقاء الإثارة في اليد والفم من برا يحافظ على متعتكِ الصريحة ضمن حدود أمانكِ.',
        partnerTip:
          'تتجاوب مع الكلام الفاحش والمداعبة الخارجية؛ أبقِ اللعب حول الحافة ولا تدفع للداخل.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'كلامه يحرق آخر حياء، جسمي يدفأ وأرجّع مؤخرتي ليده عشان يغرقني بكلامه ولمسته',
        reflection:
          'إرجاع مؤخرتكِ ليده وسط الكلام الفاحش يعني أن الخوف القديم سقط بالكامل الليلة.',
        partnerTip:
          'تطلب المزيد بجسدها مباشرة؛ واصل مداعبة الحافة برفقٍ حار وضاعف غزلك الفاحش في أذنها.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'fear_judgment',
        label: 'كلامه يشعلني لما أحسّ إني بأمان معه، وإن هالجنون سرّ بيننا ما يطلع لأحد',
        reflection:
          'يقينكِ بأن غرفتكما سركما الحصين هو المفتاح الذي يحرر شهوتكِ دون خوفٍ من أحد.',
        partnerTip:
          'عزّز إحساس السرية المطلقة بينكما؛ ذكّرها أن كل ما يجري هنا يرفع شغفك واحترامك لها.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'fear_pain_disgust',
        scopedBoundary: 'full-stop',
        label: 'كلامه ينفّرني ويذكّرني بكل شي أرفضه، فينشدّ طيزي وأطلب منه يوقف فوراً',
        reflection:
          'رفضكِ المباشر يحمي رغبتكِ الحقيقية؛ الكلام الذي ينفّر جسدكِ يجب أن يتوقف لحظتها.',
        partnerTip:
          'توقّف عن الألفاظ الفاحشة واللمس الخلفي فوراً؛ لا تعلّق على رفضها وعد لمداعبةٍ تريحها.',
      },
    ],
  }),

  makeQ('a01s1q4', {
    interactionKind: 'binary-triage',
    languageLadderTier: 2,
    threadTopicTag: 'daytime-flash',
    prompt:
      'في وسط يومكِ العادي بوقاركِ وسط الناس أو لحالكِ، لو مرّت فجأة صورة زوجكِ وهو يفرّق ردفيكِ ويطالع طيزكِ بجوع، وش يسبق فيكِ؟',
    allowMultiple: false,
    minSelect: 1,
    maxSelect: 1,
    options: [
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'يضربني بلل حار بين فخذيّ وأستغرب جوعي السري',
        reflection:
          'اشتعال بللكِ وسط هدوء النهار يفضح أن رغبتكِ حقيقية تنبع منكِ قبل حضوره.',
        partnerTip:
          'تفكر فيك بشهوةٍ صريحة حتى نهاراً؛ فاجئها برسالةٍ حارةٍ قصيرة تذكّرها أنك تشتهيها.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'social_taboo',
        label: 'أرتبك وأستغفر وأحاول أطرد الصورة من بالي بسرعة',
        reflection:
          'ارتباككِ السريع سببه تداخل صورة النهار الوقورة مع خيال الليل الجريء ليس إلا.',
        partnerTip:
          'تتردد من مزج صورة النهار بهذه الأفكار؛ افصل لها بين رزانتها نهاراً وحريتها في العتمة.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'full-stop',
        label: 'ما تشدّني هالصورة أصلاً وأرتاح لقربنا المعتاد فقط',
        reflection:
          'صفاء خيالكِ مع القرب المعتاد علامة وضوحٍ صادقة تستحق كل الاحترام.',
        partnerTip:
          'لا يحرّكها هذا التخيّل؛ ركّز شغفك وكلامك الغزلي الدافئ على المسار الأمامي الذي تحبه.',
      },
    ],
  }),

  makeQ('a01s1q5', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 1,
    threadTopicTag: 'morning-judgment',
    tonightMicroDare: 'الليلة قبل لا تنامون، اسحبي يده لخصركِ وثبّتي عينكِ في عينه خمس ثوانٍ بلا كلام.',
    prompt:
      'بعد ما سمعْتِ فحشه على طيزكِ وذبتي قدامه، يطلع في راسكِ أخطر سؤال: «لو شافني أطلب هالشي أو أفتح له طيزي بلهفة، وش بيقول عني بكرة الصبح؟ لا يظنّ إني رخيصة». وش تردّين على هالهاجس؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'fear_judgment',
        label: 'أبي أمسك وجهه وأطالع بعينه لين أسمع بصدق إن جرأتي معه تكبّرني وما تنقصني',
        reflection:
          'طلبكِ لسماع ذلك من عينه مباشرةً يقطع الشك باليقين قبل أي خطوة أعمق.',
        partnerTip:
          'تخشى تغيّر نظرتك صباحاً؛ انظر بعينها وأكّد بصوتٍ هادئ أن شهوتها معك ترفع قدرها.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'ما عاد يهمني بكرة ولا وساوس راسي، الليلة أبي أذوب لزوجي وبكرة يعرف إني أميرته',
        reflection:
          'فصلكِ الواثق بين فجور الليل ومكانة الصباح يحرّر أنوثتكِ من أكبر قيدٍ نفسي.',
        partnerTip:
          'تخطّت هاجس النظرة الصباحية؛ بادلها الفخر وذكّرها في الصباح باشتياقك لها دوماً.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'moral_conviction',
        scopedBoundary: 'full-stop',
        label: 'قلبي وضميري ما يرتاحون للخلف لا الليلة ولا بكرة، وأرتاح بعلاقتنا العادية',
        reflection:
          'احترام راحة قلبكِ وضميركِ يحمي السكينة بينكما ليلاً وصباحاً على السواء.',
        partnerTip:
          'قرارها نابع من ضميرها؛ احترمه بصدق وأثبت لها أن حبك وقربك لا يشترطان هذا المسار.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: true,
        boundaryDriver: 'fear_judgment',
        scopedBoundary: 'outer-only',
        label: 'أرتاح نبقى باللعق والمداعبة من برا بلا دخول، كذا أعيش جوعي وما أصحى بندم',
        reflection:
          'المداعبة واللعق من برا يمنحانكِ كامل السخونة دون أي ثقلٍ نفسي في الصباح.',
        partnerTip:
          'تختار اللعب الخارجي لحماية راحتها صباحاً؛ التزم بالحد الخارجي واشكر جرأتها بصدق.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'fear_judgment',
        revisable: true,
        label: 'مع إني مشتهية قربه، خوفي من نظرته بكرة لسه يكمّم لساني ويخليني أكتم آهاتي',
        reflection:
          'كتم آهاتكِ خوفاً من حكمه يسرق لذة اللحظة، وكلمةٌ صريحة منه ستكسر هذا القفل.',
        partnerTip:
          'تكتم صوتها خشية حكمك؛ احتضنها بعد القرب وامتدح صوتها وجرأتها بصراحةٍ دافئة.',
      },
    ],
  }),
];

const A01_S2_QUESTIONS: GameQuestion[] = [
  makeQ('a01s2q1', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 1,
    isAutonomousDesire: true,
    threadTopicTag: 'pain-myths',
    gentleLeadIn: 'كثير من الرعب المزروع في رأسكِ صنعته حكايات العجلة والجهل.',
    prompt:
      'كبرتي وأنتِ تسمعين حكاياتٍ تسدّ النفس عن نيك الطيز: «وجع يذبح، جروح، نزول دم، وإن البنت بس تتعذّب». وأنتِ مغمضة الحين تتخيلينه يمهّد لكِ بصبرٍ طويل وبطءٍ ما يوجع ذرة، وش تهزّ هالصورة فيكِ؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'fear_pain_disgust',
        scopedBoundary: 'full-stop',
        label: 'لسه مصدّقة إن هالمكان مؤذي ومخيف، وجسمي أغلى عندي من إني أجازف بوجعه',
        reflection:
          'حرصكِ على سلامة جسدكِ حقٌّ كامل، ولن تُدفعي نحو تجربةٍ تشعرين أنها تؤذيكِ.',
        partnerTip:
          'الخوف الصحي عندها قاطع؛ لا تجادلها في الكلام الطبي بل احترم رفضها بصدرٍ رحب.',
      },
      {
        toneTag: 'emotional',
        isHardBoundary: false,
        boundaryDriver: 'misinformation',
        label: 'مع حنان زوجي وتأنّيه أبدأ أقتنع إن الرعب كله كان من قصص العجلة والقسوة',
        reflection:
          'تمييزكِ بين قسوة القصص القديمة وبين صبر زوجكِ يفتح أمامكِ باب الثقة والهدوء.',
        partnerTip:
          'بدأت تفصل بين خرافات العجلة وحنانك؛ حافظ على صبرك الطويل لترسّخ هذا الأمان.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'partner_behavior',
        label: 'ما أخاف من الحكايات قد ما أخاف إن زوجي نفسه ينسى التمهيد ويدفع فجأة بزبه',
        reflection:
          'خوفكِ واقعي ومفهوم؛ التمهيد الطويل البطيء هو الضمان الوحيد لارتخاء العضلات.',
        partnerTip:
          'خشيتها الحقيقية هي اندفاعك؛ التزم بالتدرّج الطويل ودعها تحدد متى ينتقل الإيقاع.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'تخيّل البطء والتهيئة يخليني أضحك على خوفي القديم، وأحسّ بحرارةٍ تفتح شهوتي للامتلاء',
        reflection:
          'تحوّل الرعب إلى شوقٍ لامتلاءٍ بطيء يعني أن الخرافات سقطت وأفسحت المكان للذة.',
        partnerTip:
          'تلاشت أوهام الوجع وتفتح شغفها؛ كافئ ثقتها بتمهيدٍ سخيّ يذيب كل أعصابها.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'misinformation',
        revisable: true,
        label: 'مع كل اللي أفهمه بعقلي، أعصابي لسه مشدودة وأحسّ بتوقع وجع أول ما يقرب',
        reflection:
          'توقّع الوجع عادةٌ عصبية تزول بالتجارب الهادئة التي تثبت لجسدكِ أنه لا أذى.',
        partnerTip:
          'جسمها لا يزال يتوقّع الأذى؛ ابدأ بلمسٍ خارجيّ دافئ بلا أي نية دخول حتى يهدأ.',
      },
    ],
  }),

  makeQ('a01s2q2', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 2,
    threadTopicTag: 'front-wetness',
    prompt:
      'أصابعه الدافية تداعب فتحة طيزكِ بدواير ناعمة وهو يهمس بأفحش كلامٍ في أذنكِ، وفجأة تحسين فرجكِ نزل منه بلل حارّ وبظركِ ينبض بقوة. لما يلاحظ البلل بين فخذيكِ ويضحك بمكر: «كل هذا نزل عشان لعبت بطيزكِ؟»، وش تحسين؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'interoceptive',
        isHardBoundary: false,
        label: 'أحسّ بفخرٍ لذيذ، جسمي يثبت لي إن طيزي وبظري خط واحد يولّعني كلما لامسني صح',
        reflection:
          'إدراككِ لهذا الترابط بين بلل فرجكِ ولمس طيزكِ يضاعف حرارة استجابتكِ كلها.',
        partnerTip:
          'تتفاخر بتجاوب جسدها الحار؛ واصل تحفيز البظر والطيز معاً مع غزلٍ صريح ببللها.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'body_shame',
        label: 'وجهي يحمرّ وأخبي راسي في المخدة من الخجل، بس أرفع له مؤخرتي عشان ما يوقف',
        reflection:
          'رفع مؤخرتكِ وأنتِ تخفين وجهكِ خجلاً هو أصدق اعترافٍ بأنكِ تشتهين استمراره.',
        partnerTip:
          'تستحي من انكشاف بللها لكنها ترفع جسدها لك؛ قبّل ظهرها ولا ترفع يدك عنها.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'أعضّ شفتي وأسحب يدي على بظري أدعكه مع لمسته في طيزي: إيه، إيدك جنّنتني، لا توقف',
        reflection:
          'مشاركتكِ بيدكِ على بظركِ أثناء مداعبته لخلفكِ تفجّر أقوى شرارةٍ شبقية مشتركة.',
        partnerTip:
          'انطلقت بمبادرة نارية متزامنة؛ ثبّت يدك حول فتحتها وشجعها بلسانك على المواصلة.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'fear_judgment',
        scopedBoundary: 'full-stop',
        label: 'أرتبك وأحسّ إني انكشفت زيادة، فأبعد يده بهدوء وأرجع لحضنه المعتاد',
        reflection:
          'انكشاف جسدكِ بسرعة قد يربككِ، والعودة للحضن المعتاد تحفظ أمانكِ اللحظي.',
        partnerTip:
          'أحرجتها ملاحظتك أو فاجأها الانكشاف؛ توقف عن التعليق فوراً واحتضنها بدفءٍ مطمئن.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: false,
        boundaryDriver: 'misinformation',
        label: 'أستغرب كيف كل خوف السنين ما قدر يمنع فرجي يغرق بالبلل أول ما لمس فتحتي',
        reflection:
          'دهشتكِ من غرق فرجكِ تكسر كذبة أن المرأة لا تجد لذةً حقيقية في لمس خلفها.',
        partnerTip:
          'اكتشفت للتو استجابة جسدها الفطرية؛ حافظ على نفس الهدوء والنعومة لتكبر دهشتها.',
      },
    ],
  }),

  makeQ('a01s2q3', {
    interactionKind: 'scale',
    languageLadderTier: 1,
    threadTopicTag: 'private-conscience',
    prompt:
      'في الظلام بين يديه ومحد بالدنيا يشوف سركم، بين قناعتكِ الدينية وخوف كلام الناس، كم يلين جسمكِ لفكرة اللعب الخلفي؟',
    allowMultiple: false,
    minSelect: 1,
    maxSelect: 1,
    options: [
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'moral_conviction',
        scopedBoundary: 'full-stop',
        label: 'ضميري وقناعتي الدينية يمنعانني تماماً ولا يرتاح قلبي',
        reflection:
          'صفاء ضميركِ خط أحمر ثابت، ولا تكتمل أي لذة على حساب راحة قلبكِ وإيمانكِ.',
        partnerTip:
          'حدّ ديني صلب؛ تقبّله باحترامٍ كامل وأغلق الحديث عن هذا الجانب بلا أي ضغط.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'social_taboo',
        label: 'أعصابي تظل حذرة ويبقى في صدري شي يردّني',
        reflection:
          'الحذر في صدركِ يحتاج طمأنةً متكررة تفصل ما يرضيكما في الغرفة عن عيون الناس.',
        partnerTip:
          'لا زال التحفّظ حاضراً؛ تدرّج بلمساتٍ لطيفةٍ وأكّد لها أن خصوصيتكما مصونة دائماً.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        label: 'يهدأ خوفي من الناس وأحسّ الخصوصية تفتحني للتجربة',
        reflection:
          'سقوط الخوف من عيون الناس داخل خلوتكما هو بداية الارتخاء الجسدي الصادق.',
        partnerTip:
          'الخصوصية هدّأت توترها؛ استثمر هذا الأمان في مداعبةٍ بطيئةٍ وبلا أي استعجال.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'يطير الخوف وأحسّ جوعاً حلالاً يخليني أرخي طيزي ليده',
        reflection:
          'اجتماع السكينة مع الجوع الحلال يجعل ارتخاءكِ في يده أعمق وألذ.',
        partnerTip:
          'ارتخت وانفتحت بشغف؛ بادلها الرغبة بقبضٍ دافئٍ حنون وغزلٍ صريح يليق بثقتها.',
      },
      {
        toneTag: 'emotional',
        isHardBoundary: false,
        label: 'متأكدة إن هالستر بيننا أصدق مساحة حرية نعيشها سوا',
        reflection:
          'إيمانكِ بأن سركما سترٌ لكما يصنع من الغرفة جنةً خاصة تذوب فيها المخاوف.',
        partnerTip:
          'تجد في ستركما أمانها؛ احمِ هذا السر دائماً وكن سندها الدافئ في كل ليلة.',
      },
    ],
  }),

  makeQ('a01s2q4', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 2,
    isAutonomousDesire: true,
    threadTopicTag: 'counterfactual-drop',
    prompt:
      'وأنتِ لحالكِ الحين، تخيّلي إنكِ ضامنة تماماً إن زوجكِ الليلة ما بيدخل زبّه أبداً ولا يضغط عليكِ، وإنه بيكتفي يلحس طيزكِ ويداعب فتحتكِ وبظركِ ببطءٍ لين جسمكِ يترخى لحاله. وش تلقين نفسكِ تتمنين؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'فرجي يبتلّ بس من التخيل، لو يمهّد لي كذا بهالبطء أنا اللي بأمسك زبه وأدخله',
        reflection:
          'شوقكِ للمبادرة بنفسكِ حين يزول خوف العجلة يكشف أن الرغبة موجودة وتنتظر الأمان.',
        partnerTip:
          'تشتعل بمجرد ضمان عدم العجلة؛ التزم بالتمهيد السخي واترك لها قيادة لحظة العبور.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'outer-only',
        label: 'أذوب وأتمنى لسانه وأصابعه على طيزي بالساعات، بس دخول زبه يظل ممنوعاً عندي',
        reflection:
          'رغبتكِ القوية في اللسان والأصابع دون إيلاج مسارٌ واضح وممتع يستحق عنايةً خاصة.',
        partnerTip:
          'تعشق اللعق والمداعبة الخارجية مع رفض الإيلاج؛ تفرّغ لإشباعها خارجياً دون تجاوز.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'past_memory',
        revisable: true,
        label: 'أحسّ برغبةٍ دافية في التمهيد، لكني لسه محتاجة وقت طويل قبل أي دخول',
        reflection:
          'طلبكِ وقتاً أطول للتمهيد علامة وعي بجسدكِ تحميكِ من أي تجربة متسرّعة.',
        partnerTip:
          'ترغب في البطء ولا تزال غير مستعدة للدخول؛ صبرك أسابيع سيبني ثقتها الحقيقية.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'fear_pain_disgust',
        scopedBoundary: 'full-stop',
        label: 'حتى مع كل البطء واللسان والحنان، فكرة اللمس في طيزي ما تجذبني ولا أتقبّلها',
        reflection:
          'ثبات موقفكِ حتى مع زوال الخوف يؤكد أن حدودكِ حقيقية ولا تعبّر عن قلقٍ عابر.',
        partnerTip:
          'رفض كامل حتى للعب الخارجي البطيء؛ احترم هذا الخط واتجه لإسعادها في ما تحب.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        label: 'أول ما يموت خوف الوجع والعجلة، أكتشف إني فعلاً أبي أجرّب معه خطوة خطوة',
        reflection:
          'زوال خوف الوجع والعجلة يفتح أمامكِ فضولاً حقيقياً للتجربة الهادئة خطوة بعد خطوة.',
        partnerTip:
          'أثبتت أن العائق هو الخوف لا الرفض؛ قدّم لها خطواتٍ صغيرةٍ غير ملزمة تبني ثقتها.',
      },
    ],
  }),

  makeQ('a01s2q5', {
    interactionKind: 'priority-rank',
    languageLadderTier: 2,
    threadTopicTag: 'top-brakes',
    prompt:
      'من غير ما تجمّلين لنفسكِ أو له، لحظة ما يمسك ردفيكِ ويقرّب رأس زبه الدافي من فتحة طيزكِ، وش أثقل سببين يشدّون أعصابكِ؟',
    allowMultiple: true,
    minSelect: 2,
    maxSelect: 2,
    options: [
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'partner_behavior',
        label: 'خوفي يستعجل ويدفع من غير تمهيدٍ يريّحني',
        reflection:
          'تسميتكِ لعجلة زوجكِ كأول عائقٍ يضع الحل في يده مباشرةً بالتأنّي والصبر.',
        partnerTip:
          'وضعت يدك على السبب المباشر؛ تباطأ جداً في التمهيد وتأكّد من ارتخائها قبل الاقتراب.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'misinformation',
        label: 'قصص الوجع والجروح اللي انحفرت براسي من زمان',
        reflection:
          'اعترافكِ بأثر حكايات التخويف يسهّل تبديدها ببطءِ اللمس الحنون وتدرجه.',
        partnerTip:
          'ترتعب من حكايات الجروح والوجع؛ طمئنها بيديك ولسانك قبل التفكير في أي ضغط.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'fear_judgment',
        label: 'خوفي يتغيّر احترامه لي بكرة لو انفلتّ قدامه',
        reflection:
          'هاجس نظرة الصباح يحتاج تطميناً صادقاً من زوجكِ أن جرأتكِ تزيد افتتانه واحترامه.',
        partnerTip:
          'تخشى حكمك الصباحي؛ ذكّرها بصراحة أن تحرّرها في حضنك يرفع مكانتها بقلبك.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'social_taboo',
        label: 'صوت العيب والذنب إن البنت النظيفة ترفض هالشي',
        reflection:
          'تسمية صوت العيب القديم تساعدكِ على فصله عن حقكِ الخاص داخل غرفتكما.',
        partnerTip:
          'تتردد تحت ضغط صورة «البنت المؤدبة»؛ دلّلها وأكّد أن سريركما مساحة حرية بلا لوم.',
      },
    ],
  }),
];

const A01_S3_QUESTIONS: GameQuestion[] = [
  makeQ('a01s3q1', {
    interactionKind: 'choice',
    choiceVariant: 'erotic-split',
    languageLadderTier: 2,
    isPartnerGreenlight: true,
    threadTopicTag: 'two-faces-split',
    gentleLeadIn: 'بين وجهكِ الوقور للناس ووجهكِ الجائع في العتمة، لمن تتركين السرير الليلة؟',
    prompt:
      'فيكِ وجهين طول الوقت: البنت المؤدبة اللي الكل يشهد لرصانتها، والفاجرة اللي في خيالها تبي زبه يدخل في طيزها. تخيّلي الحين طلب منكِ في العتمة تستديرين على السرير، وتمسكين مؤخرتكِ بيديكِ وتبرزين له طيزكِ عشان يشوف فتحتكِ ويبدأ يفتحها… وش يصير فيكِ؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'البنت المؤدبة تختفي، وأستدير بلهفة وأفتح ردفيّ بيدي له وأنا ميتة عشان أحسّ بامتلائه',
        reflection:
          'استدارتكِ وفتح ردفيكِ بيديكِ إعلانٌ صارخ بسقوط القناع وانتصار أنوثتكِ الجائعة.',
        partnerTip:
          'سلّمتك المشهد بشغفٍ كامل؛ امتدح فتنتها بوقارٍ مفقود ولمسٍ سخيّ يغمر حماسها.',
      },
      {
        toneTag: 'visual',
        isHardBoundary: false,
        label: 'أرتجف ووجهي يسخن من الحياء، بس يدي تفتح مؤخرتي وألتفت أشوف جوع عينه على فتحتي',
        reflection:
          'التفاتكِ لرؤية جوعه في عينيه وسط حيائكِ يحوّل الانكشاف إلى وقودٍ يجنّنه بكِ.',
        partnerTip:
          'تشتعل حين ترى افتتانك؛ ثبّت نظرك بعينيها وبجسمها وأسمِعها مدى جنونك بهذا المشهد.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'outer-only',
        label: 'أستدير وأفتح ردفيّ لعيونه ولسانه عشان يلعق ويمتعني من برا، من غير ما نروح للإيلاج',
        reflection:
          'فتح جسدكِ لنظرته ولسانه دون إيلاج يعطيكِ ذروة الجرأة البصرية وأنتِ في أمانكِ.',
        partnerTip:
          'تسمح بالمشهد واللعق الخارجي وتمنع الإيلاج؛ اشكر انفتاحها والتزم بالحد الخارجي بدقة.',
      },
      {
        toneTag: 'agency',
        isHardBoundary: false,
        label: 'أمسك ردفيّ وأرفع طيزي له بثقة وأهمس بنبرةٍ جائعة: هذا كله لك، افتحه على راحتك',
        reflection:
          'نبرتكِ الواثقة وتسليم جسدكِ بهذا الفخر يضعانكِ في قيادة اللحظة بكل أنوثة.',
        partnerTip:
          'قادت المشهد بجرأةٍ صريحة؛ بادلها نفس الشغف وتدرّج على فتحتها بصبرٍ يليق بثقتها.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'body_shame',
        scopedBoundary: 'full-stop',
        label: 'أحسّ برفضٍ ثقيل من جوا، وما أقدر نفسياً ولا جسدياً أستدير بهالشكل فأقفل المشهد',
        reflection:
          'عدم راحتكِ للانكشاف الخلفي بهذه الصورة محفوظ دون أي حرجٍ أو ضغطٍ عليكِ.',
        partnerTip:
          'يربكها هذا الانكشاف الصريح؛ أغلق الطلب بهدوء وعد لعناقٍ حنون يخفف عنها التوتر.',
      },
    ],
  }),

  makeQ('a01s3q2', {
    interactionKind: 'scale',
    languageLadderTier: 2,
    threadTopicTag: 'pleasure-myth',
    prompt:
      'يقولون نيك الطيز للرجل بس والبنت تتعب؛ تخيّلي لسانه يلعق فتحتكِ وإصبعه يدعك بظركِ سوا، كم تصدّقين هالكذبة الحين؟',
    allowMultiple: false,
    minSelect: 1,
    maxSelect: 1,
    options: [
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'misinformation',
        scopedBoundary: 'full-stop',
        label: 'ما زلت مقتنعة إن الخلف ما فيه لي أي متعة',
        reflection:
          'قناعتكِ الحالية مسموعة، ولا يُطلب منكِ تصديق شيءٍ لا يشعر به جسدكِ الآن.',
        partnerTip:
          'لا تتصوّر لذةً خلفية لنفسها الآن؛ احترم قناعتها الصريحة ولا تجادلها فيها.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'misinformation',
        label: 'أشكّ في الخلف، بس دعك البظر لحاله يولّعني',
        reflection:
          'انتباهكِ لقوة البظر يفتح البوابة الطبيعية التي تبدأ منها كل استجابةٍ لاحقة.',
        partnerTip:
          'تركّز على البظر أولاً؛ اجعل تحفيزه أولويةً دائمة حتى يرتخي حوضها من تلقاء نفسه.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: false,
        label: 'ينكسر الوهم عندي وأتحمّس أختبر إحساس جسمي',
        reflection:
          'اهتزاز الخرافة القديمة يفسح المجال لفضولٍ حيّ يكتشف لغة جسدكِ الحقيقية.',
        partnerTip:
          'بدأ فضولها يتغلب على الخرافة؛ قدّم لها تجربة تزامنٍ لطيفة وبلا استعجال.',
      },
      {
        toneTag: 'somatic',
        isHardBoundary: false,
        label: 'أحسّ فعلاً إن مداعبة طيزي تشعل بظري وتضاعف لذته',
        reflection:
          'شعوركِ بمضاعفة نار بظركِ يؤكد أن جسدكِ يستفيد فعلاً من هذا التزامن الحار.',
        partnerTip:
          'تتفاعل بقوة مع التزامن؛ واصل الجمع بين دفء يدك على البظر والمداعبة الخلفية.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'متأكدة إن جمعهم سوا بيفجّر عندي رعشة ما تنوصف',
        reflection:
          'يقينكِ بهذا الانفجار المزدوج يضع متعتكِ أنتِ في قلب الليلة لا على هامشها.',
        partnerTip:
          'متأكدة من لذتها المزدوجة؛ اجعل إشباعها البظري والخلفي معاً شغلك الأول الليلة.',
      },
    ],
  }),

  makeQ('a01s3q3', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 3,
    isAutonomousDesire: true,
    threadTopicTag: 'rimming-taboo',
    prompt:
      'تخيّلي يترك زوجكِ فكرة النيك تماماً، وينزل بركبتيه ويدفن وجهه بين ردفيكِ ليبدأ يلعق طيزكِ بلسانه الدافي، ويطلع صوت ريقه وشهيقه واضحاً وهو يمتص فتحتكِ… قدام هالمشهد الفاحش، وش يسوي الصوت اللي يقول هالمنطقة ما تنلمس بالفم؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'social_taboo',
        label: 'أتفاجأ أول ثانية وأستحي، لكن صوت ريقه ودفء لسانه يذوّبون مقاومتي وأبدأ أستمتع',
        reflection:
          'ذوبان صدمتكِ الأولى أمام دفء لسانه يكشف أن الصوت الناقد أضعف من لذتكِ.',
        partnerTip:
          'تتفاجأ أولاً ثم تذوب بسرعة؛ ابدأ بتمهيدٍ لطيف على الردفين قبل التركيز بلسانك.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'أضيع من اللذة، كل شي براسي ينمسح قدام لسانه وأدفع طيزي بوجهه أبلع لسانه',
        reflection:
          'دفعكِ لطيزكِ في وجهه يعلن انتصار الجسد وانطفاء كل حاجزٍ نفسي قديم.',
        partnerTip:
          'منطلقة بشهوةٍ جارفة نحو اللعق؛ امنحها وقتاً سخياً ولا تتعجّل الانتقال لأي خطوة أخرى.',
      },
      {
        toneTag: 'emotional',
        isHardBoundary: false,
        label: 'تجيني صدمة حلوة يطير معها خجلي لما أشوف إنه ميت على طيزي ومستمتع بفمه',
        reflection:
          'رؤية شغفه الصادق بجسدكِ يشفي خجلكِ القديم ويثبت لكِ كم أنتِ مرغوبة بالكامل.',
        partnerTip:
          'يذيب خجلها إحساسها بأنك تشتهيها بصدق؛ عبّر بصوتك عن افتتانك بكل جزءٍ فيها.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'fear_pain_disgust',
        scopedBoundary: 'full-stop',
        label: 'ما أتحمّل فكرة الفم واللسان في طيزي، فينشدّ جسمي وأطلب منه يوقف فوراً',
        reflection:
          'تحديد ما ينفّركِ بوضوح يجنّبكِ أي إحساسٍ مزعج ويحافظ على صفاء رغبتكِ.',
        partnerTip:
          'حدّ قاطع ضد اللعق الخلفي؛ لا تقترب بفمك من هناك أبداً وتقبّل حدها باحترام.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        revisable: true,
        label: 'أحسّ بشي غريب ومثير، أخليه يلعق براحته بس بالي لسه يراقب لين أستسلم تماماً',
        reflection:
          'الإحساس الغريب والمثير بدايةٌ طبيعية ستتحول لراحةٍ كاملة حين تتأكدين من هدوئه.',
        partnerTip:
          'تختبر إحساساً جديداً بحذر؛ التزم بإيقاعٍ هادئٍ ثابت حتى ينشغل بالها باللذة وحدها.',
      },
    ],
  }),

  makeQ('a01s3q4', {
    interactionKind: 'binary-triage',
    languageLadderTier: 2,
    threadTopicTag: 'possessive-talk',
    prompt:
      'لما يشدّ خصركِ من الخلف بقوة وزبه الدافي يضغط بين ردفيكِ وهو يلهث في أذنكِ: «طيزكِ هذا لي لحالي، بأنيكه لين تدوخين». كلام التملّك هذا وش يسوي لكِ؟',
    allowMultiple: false,
    minSelect: 1,
    maxSelect: 1,
    options: [
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'يولّعني ويفضح بللي وأحسّ الحياء طار من الغرفة',
        reflection:
          'نبرة التملّك الحارة فجّرت شهوتكِ وحوّلت التردد إلى لهفةٍ عارية بين يديه.',
        partnerTip:
          'تعشق كلام التملّك في لحظة السخونة؛ امزج حزم قبضتك بحنانٍ يحفظ أمانها.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'partner_behavior',
        label: 'يثيرني جوعه لو أسلوبه دافي وممهّد بلا عجلة تشدّني',
        reflection:
          'تمييزكِ بين التملّك الحاني وبين القسوة المتسرّعة يحمي متعتكِ من الانغلاق.',
        partnerTip:
          'نبرة التملّك القاسية وحدها قد تخيفها؛ أرفق كلامك الحار بلمسٍ بطيءٍ يطمئن قلبها.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'full-stop',
        label: 'أسلوب التملّك والفحش هذا يبرد جسمي ويخليني أوقفه',
        reflection:
          'تحديد الأسلوب الذي يطفئ رغبتكِ يحفظ جمال التواصل بينكما بلا تصنّعٍ ولا نفور.',
        partnerTip:
          'الكلام الخشن يطفئها؛ بدّل نبرة التملّك الفاحش بهمّسٍ رقيقٍ دافئ يحترم مشاعرها.',
      },
    ],
  }),

  makeQ('a01s3q5', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 2,
    isAutonomousDesire: true,
    threadTopicTag: 'secret-hunger-gap',
    tonightMicroDare: 'الليلة ارسلي له من جوالكِ رسالةً من ثلاث كلمات تفضح سركِ: «الليلة أبي جرأتك».',
    prompt:
      'قدّامه تشدّين الغطاء عليكِ وتسكتين وكأنكِ تستحين حتى من الكلمة، لكن لحالكِ في الفراش خيالكِ يولّع بصورة زبه يحشر في طيزكِ وأنتِ تأنّين من اللذة. ليش هالصمت قدّامه مع إن جوعكِ في سركِ يغلي؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'agency',
        isHardBoundary: false,
        label: 'أخفي جوعي لأني تربّيت البنت ما تطلب، بس خلاص ودي أفضح له فجوري السري الليلة',
        reflection:
          'اعترافكِ بكبت الطلب هو أول كسرٍ لحاجز الصمت نحو حقكِ في المبادرة.',
        partnerTip:
          'ترغبك بجنون لكنها تربّت على كتمان الطلب؛ اسألها برفق عما تتخيله وشجعها.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'partner_behavior',
        label: 'أسكت لأني خايفة لو درى إني مشتهية، يفتكر الموضوع سهل ويستعجل عليّ قبل ما أرتاح',
        reflection:
          'خوفكِ من أن يُترجم شغفكِ كعجلةٍ متهوّرة منطقي، ويُحلّ باتفاق الإيقاع البطيء.',
        partnerTip:
          'تصمت كي لا تندفع أنت فجأة؛ طمئنها أن اعترافها بالشغف لن يغيّر تدرجك الهادئ.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'خيالي لحالي تعّبني، أبي أحسّ بثقل زبه وحرارته في طيزي صدق مو بس في راسي',
        reflection:
          'تحوّل الخيال الصامت إلى طلبٍ للواقع يعلن أنكِ جاهزة لنقل النار إلى سريركما.',
        partnerTip:
          'شوقها بلغ ذروته لتنفيذ خيالها معك؛ قابل خطوتها بحرارةٍ صابرةٍ تليق بلهفتها.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'moral_conviction',
        scopedBoundary: 'full-stop',
        label: 'لا في سري ولا قدّامه، هالموضوع ما يخطر ببالي ولا أبيه أبداً',
        reflection:
          'تطابق سركِ مع ظاهركِ يؤكد صفاء موقفكِ ووضوح رغبتكِ الحقيقية دون أي قناع.',
        partnerTip:
          'ليس لديها رغبة مكبوتة خلف صمتها؛ تقبّل صدقها تماماً ولا تظن أنها تتمنّع.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'body_shame',
        revisable: true,
        label: 'في خيالي لحالي أكون جريئة جداً، بس وقت الجد يرجع الخجل من انكشاف جسمي ويمسك لساني',
        reflection:
          'انكشاف الجسد في الواقع يربككِ أكثر من الخيال، والتدرّج في العتمة سيجسر الفجوة.',
        partnerTip:
          'تتجمّد وقت التنفيذ من حرج انكشافها؛ خفّت الإضاءة واجعل أول الخطوات تحت الغطاء.',
      },
    ],
  }),
];

const A01_S4_QUESTIONS: GameQuestion[] = [
  makeQ('a01s4q1', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 2,
    isAutonomousDesire: true,
    followUpToQuestionId: 'a01s1q2',
    threadTopicTag: 'entry-imagination',
    gentleLeadIn: 'عودي إلى خيالكِ الأول… لكن هذه المرة مع صورة الامتلاء الكامل ببطء.',
    prompt:
      'غمّضي عيونكِ وتخيّلي إنه ماسك خصركِ بقوة، وبدأ يدفع رأس زبه الدافي عشان يدخل في طيزكِ لأول مرة ببطء، لين تحسين بامتلاءٍ دافي ومجنون يفتح فتحتكِ شوي شوي… لو وصلتوا لهالنقطة، عقلكِ وش بيحسّ مع هالامتلاء الفاحش؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'fear_pain_disgust',
        scopedBoundary: 'full-stop',
        label: 'الخوف يسيطر عليّ، فتحتي تنقبض بقوة وما أقدر أستوعب هالدخول فأطلب يوقف فوراً',
        reflection:
          'رفضكِ لصورة الدخول الفعلي واضح، ووقوفكما قبل هذه الخطوة يحمي راحتكِ كاملةً.',
        partnerTip:
          'يخيفها تصوّر الامتلاء الكامل؛ أبقِ الحدود عند التلامس المريح ولا تضغط لدخول.',
      },
      {
        toneTag: 'somatic',
        isHardBoundary: false,
        label: 'أركّز على نفسي وأرخي بطني لين أحسّ فتحتي تنفتح وتقبل الامتلاء، فيطير آخر تردد',
        reflection:
          'ربطكِ بين ارتخاء البطن وقبول الامتلاء يكشف وعياً جسدياً ينهي التوتر القديم.',
        partnerTip:
          'تتجاوب بالتنفس وارتخاء البطن؛ ذكّرها في لحظة القرب أن تزفر ببطءٍ قبل كل دفع.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'outer-only',
        label: 'أول ما يضغط رأس زبه عند الفتحة أتوقف، يعجبني احتكاكه بين ردفيّ من برا بدون دخول',
        reflection:
          'الاحتكاك الخارجي بين الردفين يمنحكِ دفء قربه كاملاً مع حفظ خطكِ ضد الاختراق.',
        partnerTip:
          'تعشق الاحتكاك الخارجي بين ردفيها مع رفض الاختراق؛ استمتع معها بهذا المسار.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'عقلي يفضى من الدنيا كلها، ما يبقى غير زبه يملأ طيزي وبظري ينبض لين أطلبه يزيد',
        reflection:
          'صمت الأفكار أمام الامتلاء ونبض البظر يعني أن شهوتكِ الخلفية كسرت كل حاجزٍ نظري.',
        partnerTip:
          'منجذبة بعمق لإحساس الامتلاء المتزامن مع البظر؛ تدرّج بالتمهيد السخي حتى تذوب.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'misinformation',
        revisable: true,
        label: 'تجيني صدمة توقف تفكيري ثواني، ومع مداعبته لبظري تتحول الصدمة لموجة شهوة دافية',
        reflection:
          'دهشة البداية تتحول سريعاً لشهوةٍ دافئة حين يصاحبها لمس البظر وحنان الإيقاع.',
        partnerTip:
          'تحتاج تحفيز البظر أثناء أي لحظة توتّرٍ مبدئية ليغلبها الاشتهاء لا الصدمة.',
      },
    ],
  }),

  makeQ('a01s4q2', {
    interactionKind: 'binary-triage',
    languageLadderTier: 2,
    threadTopicTag: 'partner-pace-trigger',
    prompt:
      'في اللحظة اللي يقرب فيها من فتحة طيزكِ بإصبعه أو زبه، وش التصرف اللي من زوجكِ يخلّي فتحتكِ تلين وتنفتح أو تنقفل فوراً؟',
    allowMultiple: false,
    minSelect: 1,
    maxSelect: 1,
    options: [
      {
        toneTag: 'safety',
        isHardBoundary: false,
        label: 'لما يلحس ويمهّد بالراحة ويسمع نفسي أرتخي لوحدي',
        reflection:
          'استجابتكِ السريعة لصبره وإنصاته لأنفاسكِ تثبت أن مفتاح جسدكِ هو التمهيد الهادئ.',
        partnerTip:
          'صبرك وإنصاتك لأنفاسها يفتحانها بسهولة؛ استثمر وقتاً طويلاً باللسان واليد أولاً قبل الدخول.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'partner_behavior',
        label: 'لما يندفع بعجلة بدون تمهيد أنقفل فوراً',
        reflection:
          'انغلاقكِ أمام العجلة ردّة فعلٍ دفاعية طبيعية لحماية جسدكِ من الفجاءة.',
        partnerTip:
          'اندفاعك يغلقها لحظياً؛ أبطئ حركتك والتزم بإذنها الصريح عند كل انتقال قادم.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'fear_pain_disgust',
        scopedBoundary: 'full-stop',
        label: 'مهما تأنّى وصبر، الدخول الخلفي يظل مرفوضاً عندي',
        reflection:
          'وضوح موقفكِ بأن الإيلاج الخلفي مرفوض لا يتغيّر بالأسلوب يختصر كل التباس.',
        partnerTip:
          'لا تحاول إقناعها بأن البطء سيغير رأيها؛ حدّها تجاه الدخول ثابت ومحترم.',
      },
    ],
  }),

  makeQ('a01s4q3', {
    interactionKind: 'choice',
    choiceVariant: 'spectrum',
    languageLadderTier: 2,
    followUpToQuestionId: 'a01s2q1',
    threadTopicTag: 'obligation-fear',
    prompt:
      'أكثر هاجس يخلي البنت تهرب من الفكرة قبل ما تبدأ: «لو فتحت له طيزي مرة ورضيت، أخاف بكرة يصير فرضاً عليّ كل ليلة حتى لو تعبانة أو ما لي خلق». لو طاح هالخوف من صدركِ، وش يتغيّر؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'relational_safety',
        label: 'أرتاح لما يثبت لي إن الرفض في أي ليلة مقبول بحبٍّ وما فيه زعل ولا إلزام',
        reflection:
          'حرية قول لا في أي ليلة قادمة هي التي تجعل قول نعم الليلة صادقاً ومشتهى.',
        partnerTip:
          'تخشى تحوّل الموافقة إلى واجب؛ عاهدها أن كل ليلة تخضع لمزاجها الحر بلا زعل.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'أي فرض وأي خوف، لو ذقت هاللذة في طيزي أنا اللي بأطلبه كل ما اشتقت',
        reflection:
          'ثقتكِ بأن اللذة نفسها ستدفعكِ للطلب تنسف فكرة الإكراه من جذورها.',
        partnerTip:
          'تعرف أنها ستشتاق لو أتقنت إسعادها؛ اهتم بجودة متعتها لتأتي إليك بنفسها.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'full-stop',
        label: 'حتى لو القرار بيدي مية بالمية، ما أبي أفتح هالباب من أساسه',
        reflection:
          'رفضكِ حتى مع امتلاك كامل القرار يثبت أن عدم رغبتكِ أصيل ومستقل.',
        partnerTip:
          'لا يغريها فتح الباب ولو بشروطها؛ أغلق الملف باحترام وكن مخلصاً لراحتها.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: false,
        label: 'أول ما أضمن إن زر التوقف بيدي أنا، يرجع فضولي أجرّب معه وأنا مطمئنة',
        reflection:
          'معرفتكِ أن زر الإيقاف بيدكِ يُطلق فضولكِ المؤجّل دون خوفٍ من فقدان السيطرة.',
        partnerTip:
          'تمليكها زر الإيقاف يشعل فضولها؛ أطع أي كلمة توقف منها فوراً فتثق بك تماماً.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'relational_safety',
        revisable: true,
        label: 'نتفق من الأول إنها تجربة وقت ما أرتاح وأشتهي، والمرة الجاية ما تصير إلا بإشارتي',
        reflection:
          'ربط التجربة القادمة بإشارتكِ الحرة يحمي عفويتكِ ويجعل كل خطوةٍ برغبتكِ.',
        partnerTip:
          'اشترطت ألا يتكرر إلا بإشارتها؛ وافق بابتسامةٍ واثقة ولا تلمّح للطلب متى تعبت.',
      },
    ],
  }),

  makeQ('a01s4q4', {
    interactionKind: 'scale',
    languageLadderTier: 3,
    threadTopicTag: 'pelvic-exhale',
    prompt:
      'تخيّلي تاخذين شهيقاً عميقاً وتطلّعين زفيراً طويلاً وأنتِ ترخين بطنكِ وعضلات طيزكِ تحت كفّه الدافية خمس ثوانٍ بلا ضغط… كم يفرق الارتخاء عن الخوف؟',
    allowMultiple: false,
    minSelect: 1,
    maxSelect: 1,
    options: [
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'fear_pain_disgust',
        scopedBoundary: 'full-stop',
        label: 'يظل طيزي مشدوداً وما أرتاح نكمّل',
        reflection:
          'استمرار الشدّ رغم التنفس علامة على ضرورة التوقف الفوري دون مكابرة.',
        partnerTip:
          'جسمها لم يرتخِ رغم التنفس؛ توقّف عن المسار الخلفي وامنحها حضناً دافئاً هادئاً.',
      },
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        label: 'يخف الشد شوي بس بالي لسه صاحي يراقب',
        reflection:
          'انحسار الشدّ خطوة ممتازة، والمراقبة الذهنية تزول كلما طال اللمس الحنون.',
        partnerTip:
          'بدأ الارتخاء مع بقاء حذرٍ ذهني؛ واصل اللمس البطيء ولا تستعجل خطوة تالية.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        label: 'أحس بالأمان وإني ماسكة زمام جسمي بنفسي',
        reflection:
          'شعوركِ بملكية جسدكِ وقت التنفس هو القاعدة الذهبية لأي متعةٍ عميقة لاحقاً.',
        partnerTip:
          'شعرت بالتحكم والأمان؛ ثبّت هذا الشعور بسؤالها اللطيف عما تحبه الآن بالضبط.',
      },
      {
        toneTag: 'somatic',
        isHardBoundary: false,
        label: 'فتحتي تدفأ وترتخي وتبدأ تستعد للاستقبال',
        reflection:
          'استجابة فتحتكِ بالدفء والانفتاح التلقائي بعد الزفير دليل استرخاءٍ عضلي حقيقي.',
        partnerTip:
          'ارتخت عضلاتها واستجابت بالدفء؛ حافظ على نفس النعومة حتى تقودك إليك بنفسها.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'الارتخاء يتحول لجوعٍ يخليني أتمنى يقرب أكثر',
        reflection:
          'انقلاب الارتخاء إلى جوعٍ فوري يثبت أن التوتر كان الحاجز الوحيد أمام شغفكِ.',
        partnerTip:
          'الزفير أيقظ شهوتها فوراً؛ بادلها القرب والهمس الحار بنفس الوتيرة الهادئة الدافئة.',
      },
    ],
  }),

  makeQ('a01s4q5', {
    interactionKind: 'choice',
    choiceVariant: 'erotic-split',
    languageLadderTier: 3,
    followUpToQuestionId: 'a01s3q1',
    threadTopicTag: 'kneeling-imagination',
    prompt:
      'لو تخيّلتِ نفسكِ مستديرة قدامه في نور الغرفة الخافت، يفرّق ردفيكِ بيديه ويضغط رأس زبه الدافي على فتحتكِ ويسأل بصوتٍ مبحوح: «أفتحه ببطء الحين، ولا نكمّل باللسان والأصابع من برا بس؟». قلبكِ وجسمكِ وش يختارون؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'visual',
        isHardBoundary: false,
        label: 'ألتفت فوق كتفي أشوف لهفة عينه وأرخي حوضي: ادخل ببطء وأنت تطالعني',
        reflection:
          'تواصلكِ البصري فوق كتفكِ مع إرخاء الحوض يجمع الشغف والثقة في مشهدٍ واحد.',
        partnerTip:
          'تستمد جرأتها من نظرة عينك؛ حافظ على التواصل البصري معها وتحرّك ببطء شديد.',
      },
      {
        toneTag: 'agency',
        isHardBoundary: false,
        label: 'أمسك زبه بيدي وأثبّته على فتحتي: أنا اللي برجع عليك وأفتح طيزي شوي شوي',
        reflection:
          'توجيهكِ لزبه بيدكِ وتحكمكِ في الرجوع يمنحانكِ أمان السيطرة وأقصى متعة ممكنة.',
        partnerTip:
          'أمسكت زمام المبادرة لتتحكم بالسرعة والعمق؛ اثبت مكانك واترك لها الحركة وحدها.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'outer-only',
        label: 'لسانك وأصابعك على فتحتي يجنّنون فرجي، بس خلّنا برا بدون دخول زبك جواي',
        reflection:
          'حسمكِ الرائع للمسار الخارجي يبقينا في قمة اشتعال اللسان واليد بلا ضغط إيلاج.',
        partnerTip:
          'تريد الاستمرار باللسان والأصابع خارجياً وترفض الإيلاج؛ لبِّ اختيارها بكل حماس واهتمام.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'أدفن وجهي بالمخدة وأفرّق ساقيّ أكثر: أدخله الحين، أبي أحسّ بامتلائك كله',
        reflection:
          'استعدادكِ الكامل وتسليم جسدكِ لهذه الرغبة الفاحشة يشعلان الليلة حتى أقصاها.',
        partnerTip:
          'مستعدة تماماً للامتلاء معك؛ تحلَّ بأقصى درجات الصبر والتدرج حتى يذوب كل جسمها.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'body_shame',
        scopedBoundary: 'full-stop',
        label: 'لحظة الدخول ثقيلة على قلبي، فألفّ لحضنه المعتاد وأكتفي بقربنا الدافي',
        reflection:
          'عودتكِ لحضنه المعتاد حين يثقل قلبكِ تحفظ جمال ليلتكما بلا أي مجاملةٍ متعبة.',
        partnerTip:
          'توقّفت قبل البدء وعادت لحضنك؛ رحّب بها بعناقٍ دافئ يثبت أمانها بجانبك.',
      },
    ],
  }),
];

const A01_S5_QUESTIONS: GameQuestion[] = [
  makeQ('a01s5q1', {
    interactionKind: 'choice',
    choiceVariant: 'spoken-confession',
    languageLadderTier: 2,
    followUpToQuestionId: 'a01s1q5',
    threadTopicTag: 'post-intimacy-verdict',
    gentleLeadIn: 'تخيّلي السكون بعد الذروة… واسمعي أي صوتٍ يبقى حياً في صدركِ.',
    prompt:
      'تخيّلي بعد ما يفرّغ زوجكِ شهوته أو ينسحب ببطء ويخلّي طيزكِ دافي ومرتخي، هل تحسين صوت العيب بيرجع يأنّبكِ ويحاسبكِ؟ ولو سألكِ الحين بصراحة تهمسين له باللي في قلبكِ، وش تقولين؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'hesitation',
        isHardBoundary: false,
        boundaryDriver: 'fear_judgment',
        label: '«بصراحة، جسمي ذاب من فحشك ولذتك، بس لسه أحتاج أسمع بكرة إن قدري عندك زاد»',
        reflection:
          'اعترافكِ الصادق بحاجتكِ لحضن الصباح يوجّه زوجكِ لما يطرد أي شبح للندم.',
        partnerTip:
          'أشعلها الجنس لكنها تحتاج احتواء الصباح؛ احتضنها بعد الذروة وأكد حبك في الغد.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: '«أحسّ براحةٍ وخدر يموتني حلاوة، ودفء طيزي المرتخي سكت كل كلام الناس اللي براسي»',
        reflection:
          'هذا الخدر الراضي يثبت أن تجربتكِ الحلال في الغرفة أقوى من كل تهويل الخارج.',
        partnerTip:
          'متصالحة ومستمتعة بعمق بعد الفكرة؛ دلّلها بالمسح الدافئ والهمس الممتن الحنون بجانبها.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'partner_behavior',
        label: '«لما تمشي معي بهدوء ورفق أنسى الخوف كله، بس لو استعجلت يرجع القلق يمسكني»',
        reflection:
          'وضعكِ القاعدة الذهبية لزوجكِ بصراحة يحوّل تجاربكما القادمة لمتعةٍ صافية مطمئنة.',
        partnerTip:
          'ربطت سعادتها كلها بهدوئك ورفقك؛ تذكّر دائماً أن رفقك هو سر استسلامها الكامل.',
      },
      {
        toneTag: 'agency',
        isHardBoundary: false,
        label: '«ما عاد يرجع أي ذنب، الليلة عرفت طعْم فجوري الحلال معك وبأطلبه منك بصوتي بلا خجل»',
        reflection:
          'انتقالكِ إلى التصريح الصوتي بما تشتهين يختم زمن الخوف ويعلن ولادة حريتكِ.',
        partnerTip:
          'تحرّرت من الشعور بالذنب وتعدك بالمبادرة؛ استقبل طلباتها القادمة بشغفٍ وحبٍ وافتتان.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'full-stop',
        label: '«أحب دفئك وحنانك جداً، بس تأكدت إن راحتي الكاملة في قربنا المعتاد وبس»',
        reflection:
          'ثبات راحتكِ في القرب المعتاد يستحق الاحترام الدائم ليبقى قلبكِ مطمئناً في كل ليلة.',
        partnerTip:
          'حسمت رغبتها في القرب الأمامي فقط؛ أشبعها فيه حباً وشغفاً بلا تذكير بالخلف.',
      },
    ],
  }),

  makeQ('a01s5q2', {
    interactionKind: 'priority-rank',
    languageLadderTier: 2,
    threadTopicTag: 'golden-conditions',
    prompt:
      'عشان يموت كل توتر قديم وتفتحين له نفسكِ وأنتِ ميتة شغف، وش أهم شرطين لازم يضمنهم لكِ زوجكِ في الغرفة؟',
    allowMultiple: true,
    minSelect: 2,
    maxSelect: 2,
    options: [
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'partner_behavior',
        label: 'تمهيد طويل وبطيء بلسانه وأصابعه قبل ما يقرب زبه',
        reflection:
          'اشتراط التمهيد الطويل البطيء بيده ولسانه هو الضمان الجسدي الأول لأمانكِ.',
        partnerTip:
          'أول شرط لها هو صبرك باللسان والأصابع طويلاً قبل أي اقتراب؛ التزم به تماماً.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        boundaryDriver: 'relational_safety',
        label: 'يوقف فوراً في الثانية اللي أقول فيها لحظة',
        reflection:
          'ضمان التوقف في ثانيةٍ واحدةٍ يبني الثقة التي تجعل جسدكِ يرتخي بحرية.',
        partnerTip:
          'تثق حين تتأكد أن كلمة «لحظة» توقف كل شيء فوراً؛ نفّذها دوماً بلا تردد.',
      },
      {
        toneTag: 'somatic',
        isHardBoundary: false,
        boundaryDriver: 'misinformation',
        label: 'يداعب بظري وفرجي بالتوازي لين أغرق بالبلل',
        reflection:
          'ربط البظر وبلل الفرج بالتهيئة الخلفية هو مفتاح المتعة الفسيولوجية للمرأة.',
        partnerTip:
          'تحتاج إشباع بظرها بالتوازي لتغرق في البلل وترتخي عضلاتها طبيعياً؛ اجعله أساساً.',
      },
      {
        toneTag: 'emotional',
        isHardBoundary: false,
        boundaryDriver: 'fear_judgment',
        label: 'يثبت لي بكلامه ونظرته إن جرأتي معه تكبّرني بعينه',
        reflection:
          'تثبيت كرامتكِ ومكانتكِ بقلبه يحرّر جرأتكِ من أي خوفٍ من نظرة الغد.',
        partnerTip:
          'اجعل غزلك الصريح بها وإعزازك الصادق لجرأتها حاضراً دائماً قبل الليل وبعده.',
      },
    ],
  }),

  makeQ('a01s5q3', {
    interactionKind: 'choice',
    choiceVariant: 'erotic-split',
    languageLadderTier: 3,
    isAutonomousDesire: true,
    threadTopicTag: 'unfiltered-secret-wish',
    prompt:
      'في لحظة صدقٍ وشبقٍ لحالكِ، لو انمسح كلام الناس وخوف نظرة الصباح من الدنيا كلها هالثانية، وش أجرأ مشهدٍ في طيزكِ تتمنين زوجكِ يسويه لكِ الليلة بلا ذرة خجل؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'أطلبه يلعق طيزي لين أرجف، وبعدها يحشر زبه ببطء وأنا أصرخ باسمه من اللذة',
        reflection:
          'صراحة هذا الحلم تجمع بين جوعكِ للّعق البطيء وشهوتكِ لامتلائه وأنتِ تنادينه.',
        partnerTip:
          'رغبتها الصريحة تمزج اللعق العميق بالتدرج البطيء للدخول؛ لبِّ هذا الحلم بصبرٍ حار.',
      },
      {
        toneTag: 'visual',
        isHardBoundary: false,
        label: 'أفتح له ردفيّ بيدي قدام عينه يشوف فتحتي تنفتح لزبه وهو يهمس بأفحش كلامه',
        reflection:
          'تلاقي نظرته الفاحشة مع غزله وأنتِ تفتحين له جسدكِ يحقق ذروة الانفلات الحلال.',
        partnerTip:
          'تشتهي أن تفتح جسدها لنظراتك الجائعة مع فحش كلامك؛ أشبع عينيها وأذنيها غزلاً.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'body_shame',
        scopedBoundary: 'full-stop',
        label: 'حتى لو انمسح كلام الناس، رغبتي الصادقة مكتفية بقربنا العادي وما فيها أي خيال خلفي',
        reflection:
          'تجرّد اختياركِ من ضغط الناس يؤكد أن رغبتكِ الحرة تنحصر في القرب المعتاد.',
        partnerTip:
          'رغبتها الفطرية مكتفية بالقرب الأمامي حتى بدون أي ضغوط خارجية؛ احترم خيارها.',
      },
      {
        toneTag: 'somatic',
        isHardBoundary: false,
        label: 'أتمناه يدعك بظري بقوة وهو يدفع زبه في طيزي لين تنفجر رعشتي المزدوجة تحته',
        reflection:
          'طلبكِ الصريح للرعشة المزدوجة يضع ذروتكِ أنتِ في قلب المشهد بلا مجاملة.',
        partnerTip:
          'تعرف طريق رعشتها بدقة: إثارة البظر بقوةٍ بالتوازي مع الدفع البطيء في الخلف.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'outer-only',
        label: 'أتمناه يغرق طيزي بلسانه وشفايفه وأصابعه بالساعات من غير ما يدخل زبه أبداً',
        reflection:
          'شغفكِ الغامر باللعق والشفتين دون إيلاج يمنحكِ ساعاتٍ من النشوة المأمونة.',
        partnerTip:
          'حلمها الكامل في اللعق والمداعبة الخارجية طويلة النفس؛ تفرّغ لإسعادها دون إيلاج.',
      },
    ],
  }),

  makeQ('a01s5q4', {
    interactionKind: 'binary-triage',
    languageLadderTier: 2,
    threadTopicTag: 'axis-verdict',
    prompt:
      'بعد ما واجهتِ صوت التربية، حكايات الوجع، وخوف نظرة بكرة من غير مجاملة، وش القرار الصادق اللي يمثّل جسمكِ الليلة؟',
    allowMultiple: false,
    minSelect: 1,
    maxSelect: 1,
    options: [
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: 'باب طيزي انفتح بالصبر والتدرّج وأبي أعيش هاللذة',
        reflection:
          'انفتاحكِ الصبور على هذا الباب يبدأ فصلاً أجرأ وأمتع بينكما خطوةً خطوة.',
        partnerTip:
          'أعلنت استعدادها بالتدرج الصبور؛ كن أهلاً لثقتها ولا تتعجّل قطف الثمرة دفعة.',
      },
      {
        toneTag: 'curiosity',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'outer-only',
        label: 'أشتهي اللعق واللمس الخارجي فقط بدون دخول زبه',
        reflection:
          'إقبالكِ على اللعق واللمس الخارجي يفتح لكِ باباً مشتعلاً مع حفظ خطكِ.',
        partnerTip:
          'حدّها واضح ومثير: لعبٌ ولعقٌ خارجي بلا دخول؛ التزم به واشكر صراحتها.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'moral_conviction',
        scopedBoundary: 'full-stop',
        label: 'راحتي وقناعتي تظل في علاقتنا العادية فقط',
        reflection:
          'قراركِ النهائي الصادق محفوظ ومحترم، ولا يقلّل أبداً من شغفكما وحرارتكما معاً.',
        partnerTip:
          'أغلقت هذا الباب بوضوحٍ تام؛ احترم خيارها وأظهر أن حبك لها يفوق كل شيء.',
      },
    ],
  }),

  makeQ('a01s5q5', {
    interactionKind: 'choice',
    choiceVariant: 'spoken-confession',
    languageLadderTier: 3,
    threadTopicTag: 'bedroom-vow',
    gentleLeadIn: 'كلمة صادقة تهمسينها في أذنه وتبقى عهدكما السري تحت الغطاء.',
    tonightMicroDare: 'اهمسِي في أذنه الليلة تحت الغطاء بنفس جملة العهد اللي اخترتِها الحين.',
    prompt:
      'وأنتِ لاصقة بصدره تحت الغطاء وجسمكِ لسه ساخن بعد هالحكي، يمرّر يده على مؤخرتكِ ويهمس في أذنكِ: «عطيني كلمة عهد تبقى بيني وبينكِ كل ما قفلنا بابنا بالليل». وش تهمسين بأذنه؟',
    allowMultiple: false,
    minSelect: 1,
    options: [
      {
        toneTag: 'emotional',
        isHardBoundary: false,
        label: '«أمانك وحلالك شالوا خوف سنين، ومن الليلة ما أستحي من جسمي ولا من لذتي تحت يدك»',
        reflection:
          'اجتماع الأمان بالتحرر يصنع عهداً دافئاً يذيب خجل السنين إلى غير رجعة.',
        partnerTip:
          'منحتك عهد ثقةٍ وتحرر؛ احتضنها بحرارةٍ وأكّد لها أنك حامي أمانها ولذتها دائماً.',
      },
      {
        toneTag: 'agency',
        isHardBoundary: false,
        label: '«ما عاد بكتم آهاتي ولا بللي، متى ما اشتهيت لسانك أو زبك على طيزي بطلبها منك»',
        reflection:
          'تعهدكِ بطلب ما تشتهينه بصوتكِ يفتح أبواب ليالٍ حارة يقودها صدقكما معاً.',
        partnerTip:
          'وعدتك بكسر صمتها والطلب الصريح؛ شجّع مبادرتها المقبلة بجنونٍ ولهفةٍ وشغفٍ مضاعف.',
      },
      {
        toneTag: 'desire',
        isHardBoundary: false,
        label: '«برّا وقورة بين الناس، بس تحت غطاك أنا فاجرتك الجائعة لكل لعقة ونيكة تشتهيها مني»',
        reflection:
          'هذا الوعد الفاحش يضع سركما المشتعل في أعلى ذروته تحت الغطاء لكما وحدكما.',
        partnerTip:
          'أعلنت انفلاتها الكامل لك وحدك؛ احتفظ بهذا السر واغمرها شغفاً وحناناً بعد كل ليلة.',
      },
      {
        toneTag: 'boundary',
        isHardBoundary: true,
        boundaryDriver: 'relational_safety',
        scopedBoundary: 'full-stop',
        label: '«حبنا يكبر بأماننا، وعهدي معك نكمل دايم بالقرب الدافي اللي يريح قلبي وجسدي»',
        reflection:
          'تثبيت العهد على ما يريح قلبكِ وجسدكِ يحفظ جمال علاقتكما ومودتكما كل ليلة.',
        partnerTip:
          'عاهدتك على الحب والقرب الذي يريحها؛ التزم بحدودها وكن أدفأ مأوى لقلبها.',
      },
      {
        toneTag: 'safety',
        isHardBoundary: false,
        label: '«بصبرك وتدرجك معي، كل قلقٍ قديم يموت وتكبر حرارتي وجرأتي بين يديك ليلة ورا ليلة»',
        reflection:
          'عهود التدرّج الهادئ تبني ثقةً متينة ترفع حرارتكِ ليلةً بعد ليلةٍ بلا نكوص.',
        partnerTip:
          'تعدك بتصاعد حرارتها مع صبرك؛ التزم بالتدرّج الليلي الهادئ وستفاجئك بجرأتها وحدها.',
      },
    ],
  }),
];

export const AXIS_01_BELIEFS: GameRealm = {
  id: A01_REALM_ID,
  journeyId: 'season-1-backdoor',
  semanticSlug: 'a01-beliefs',
  order: 1,
  romanNumeral: 'I',
  title: 'الموروثات',
  tagline: 'مواجهة الصوت السري القديم وتحرير شهوتكِ بين يديه بلا أقنعة',
  description:
    'مواجهة صريحة لثنائية العيب والانفلات، خوف نظرة الصباح، وخرافات الوجع لتسمعي صوت جسدكِ الحقيقي.',
  primingWhisper:
    'أطفئي كل صوتٍ يراقبكِ برا هالغرفة، هنا وحدكِ مع زوجكِ ومن حقكِ تذوبين وتشتهين بصراحة.',
  readinessTier: 1,
  stageRole: 'decondition',
  accentHex: '#D6286C',
  secondaryHex: '#FFDCE9',
  artworkSrc: '/src/assets/images/w01_values_heritage_1794580103725.webp',
  motif: 'crescent',
  sets: [
    {
      id: 'a01s1',
      realmId: A01_REALM_ID,
      indexLabel: PULSE_BLUEPRINTS[0].indexLabel,
      title: PULSE_BLUEPRINTS[0].buildTitle('الموروثات'),
      subtitle: PULSE_BLUEPRINTS[0].buildSubtitle('الموروثات'),
      questions: A01_S1_QUESTIONS,
    },
    {
      id: 'a01s2',
      realmId: A01_REALM_ID,
      indexLabel: PULSE_BLUEPRINTS[1].indexLabel,
      title: PULSE_BLUEPRINTS[1].buildTitle('الموروثات'),
      subtitle: PULSE_BLUEPRINTS[1].buildSubtitle('الموروثات'),
      questions: A01_S2_QUESTIONS,
    },
    {
      id: 'a01s3',
      realmId: A01_REALM_ID,
      indexLabel: PULSE_BLUEPRINTS[2].indexLabel,
      title: PULSE_BLUEPRINTS[2].buildTitle('الموروثات'),
      subtitle: PULSE_BLUEPRINTS[2].buildSubtitle('الموروثات'),
      questions: A01_S3_QUESTIONS,
    },
    {
      id: 'a01s4',
      realmId: A01_REALM_ID,
      indexLabel: PULSE_BLUEPRINTS[3].indexLabel,
      title: PULSE_BLUEPRINTS[3].buildTitle('الموروثات'),
      subtitle: PULSE_BLUEPRINTS[3].buildSubtitle('الموروثات'),
      questions: A01_S4_QUESTIONS,
    },
    {
      id: 'a01s5',
      realmId: A01_REALM_ID,
      indexLabel: PULSE_BLUEPRINTS[4].indexLabel,
      title: PULSE_BLUEPRINTS[4].buildTitle('الموروثات'),
      subtitle: PULSE_BLUEPRINTS[4].buildSubtitle('الموروثات'),
      questions: A01_S5_QUESTIONS,
    },
  ],
};

export const A01_SETS: QuestionSet[] = AXIS_01_BELIEFS.sets;
