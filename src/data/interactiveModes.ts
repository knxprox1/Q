import type { GameProgress, GameQuestion, GameRealm, QuestionSet } from './types';

export type DareCardTier = 'gentle' | 'warm' | 'velvet';

export interface DareCardItem {
  id: string;
  tier: DareCardTier;
  tierLabel: string;
  title: string;
  prompt: string;
  hint: string;
  accentHex: string;
}

export interface DialogueTopicItem {
  id: string;
  category: string;
  title: string;
  prompt: string;
  followUp: string;
  accentHex: string;
}

export interface EveningChallengeItem {
  id: string;
  title: string;
  prompt: string;
  durationSec: number;
  rewardNote: string;
  accentHex: string;
}

export const DARE_CARDS_DECK: DareCardItem[] = [
  // Gentle (10)
  {
    id: 'card-g-1',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'نبضة افتتاح بلا عجلة',
    prompt: 'انظرا في عيني بعضكما واصِفا بكلمتين فقط أكثر ما يوقظ الدفء والأمان فيكما مع بداية الليلة.',
    hint: 'ابدآ بالصمت المصغي عشرين ثانية قبل أن تلامس الكفّ الكفّ.',
    accentHex: '#D6286C',
  },
  {
    id: 'card-g-2',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'تفصيل يسحرني فيك',
    prompt: 'اذكرا تفصيلاً محدداً في جسد الشريك، رائحته، أو بحة صوته يلفت انتباهكما ويُغريكما هذه الأيام.',
    hint: 'الإطراء الدقيق أشدّ إشعالاً من المجاملات العامة.',
    accentHex: '#D6286C',
  },
  {
    id: 'card-g-3',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'تعديل الإضاءة والإيقاع',
    prompt: 'غيّرا تفصيلاً حسياً واحداً في الغرفة الآن: إضاءة عنبرية أهدأ، إبعاد الهواتف، أو عطر دافئ يمهّد للتقارب.',
    hint: 'إسقاط النور القاسي يذيب نصف التحفّظ الذهني فوراً.',
    accentHex: '#C42264',
  },
  {
    id: 'card-g-4',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'ذكرى لا تزال دافئة',
    prompt: 'استعيدا أقرب لحظة حميمية جمعتكما مؤخراً، وحدّدا اللحظة الدقيقة التي ارتفعت فيها حرارتكما معاً.',
    hint: 'تذكّر الشرارة الماضية يفتح شهية إعادة إشعالها الليلة.',
    accentHex: '#D6286C',
  },
  {
    id: 'card-g-5',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'شفرة الحضور الكامل',
    prompt: 'ما اللمسة الهادئة أو النظرة الصامتة التي تعني بينكما: «أنا أشتهي قربك الآن دون انشغال»؟',
    hint: 'اعتمِداها إشارة سرية خاصة بكما طوال الأسبوع.',
    accentHex: '#C42264',
  },
  {
    id: 'card-g-6',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'رسالة موعدٍ خاص',
    prompt: 'أرسلا الآن سطراً واحداً في الدردشة الخاصة يصف كيف تشتهيان ختام هذه الليلة بالتفصيل.',
    hint: 'الكتابة بالصراحة تختصر التمهيد الطويل وتضاعف الترقّب.',
    accentHex: '#D6286C',
  },
  {
    id: 'card-g-7',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'مسار الرقبة والكتفين',
    prompt: 'لمدة دقيقة واحدة، يمرّر أحدكما أنامله وشفاهه ببطء شديد من خلف الأذن حتى منحنى الكتف وأسفل الظهر.',
    hint: 'البطء هنا يخفض توتر النهار ويوقظ القشعريرة.',
    accentHex: '#C42264',
  },
  {
    id: 'card-g-8',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'دفء الحضن الملتصق',
    prompt: 'التصقا صدراً بظهر أو وجهاً لوجه بملابس خفيفة دون استعجال حتى تسمعا إيقاع التنفّس يتوحد.',
    hint: 'اطلبا ثبات العناق دقيقة كاملة قبل تحريك اليدين.',
    accentHex: '#D6286C',
  },
  {
    id: 'card-g-9',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'لفتة الجمال الصادق',
    prompt: 'أخبرا بعضكما بجزءٍ من جسد الشريك يستحق أن يُقبَّل الليلة أكثر من المعتاد، ولماذا.',
    hint: 'المصارحة بالإعجاب تكسر أي قلق صامت حول المظهر.',
    accentHex: '#C42264',
  },
  {
    id: 'card-g-10',
    tier: 'gentle',
    tierLabel: 'جرأة هادئة',
    title: 'شرارة نهار الغد',
    prompt: 'اتفقا على تلميح جريء واحد يرسله أحدكما للآخر ظهراً غداً ليبقى الشوق مشتعلاً حتى الليل.',
    hint: 'انتظار المساء من منتصف النهار نصف لذة الليلة.',
    accentHex: '#D6286C',
  },

  // Warm (10)
  {
    id: 'card-w-1',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'مفتاح كسر الجمود',
    prompt: 'ما اللمسة الثقيلة الدافئة — مثل ضمّ الخصر أو الفلقتين — التي تذيب أي توتر أو خجلٍ في ثوانٍ؟',
    hint: 'الكفّ الواثقة الثقيلة تطمئن الأعصاب أكثر من اللمس المتردد الخفيف.',
    accentHex: '#B4226A',
  },
  {
    id: 'card-w-2',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'هندسة إيقاع اللمس',
    prompt: 'هل يذوب كل منكما في التمهيد الزيتي البطيء الطويل أم يفضّل الاشتعال السريع مع قبضة حارة؟',
    hint: 'المصارحة بالإيقاع تنقذ اللحظة من التباعد في التوقيت.',
    accentHex: '#B4226A',
  },
  {
    id: 'card-w-3',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'فضول حسي جديد',
    prompt: 'اذكرا تجربة حسية أو وضعية واحدة لم تمنحاها حقها الكافي مؤخراً وتشتاقان لتجربتها هذا الأسبوع.',
    hint: 'سمّيا الفكرة بوضوح دون تجميل مبالغ فيه.',
    accentHex: '#BA1D58',
  },
  {
    id: 'card-w-4',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'ما يُسقط القناع تماماً',
    prompt: 'ما الجملة الصريحة أو النظرة المفتونة من الشريك التي تسقط عندها كل دفاعات الخجل داخل الغرفة؟',
    hint: 'احفظا هذه البطاقة لتتذكّرا أسرع مفاتيح التحرّر.',
    accentHex: '#B4226A',
  },
  {
    id: 'card-w-5',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'جرأة الصوت والهمس',
    prompt: 'ما الكلمة الجريئة أو الأنين المسموع الذي يرفع حرارة الغرفة فوراً حين يُنطق عند الأذن؟',
    hint: 'اختارا كلمةً واحدة لتجرّبا نطقها بصوت مسموع الليلة.',
    accentHex: '#BA1D58',
  },
  {
    id: 'card-w-6',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'أسلوب المبادرة المثير',
    prompt: 'كيف يحب كل منكما أن يتلقّى مبادرةً صريحة من الآخر دون تلميح خجول: بقبلة رقبة، برسالة، أم بجذب اليد مباشرة؟',
    hint: 'المبادرة الواثقة ترفع الاستجابة من الثانية الأولى.',
    accentHex: '#B4226A',
  },
  {
    id: 'card-w-7',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'طقس الدش والزيت الدافئ',
    prompt: 'بعد حمامٍ دافئ مشترك، يختار أحدكما أن يتمدّد على بطنه ليتلقى خمس دقائق من التزييت البطيء للظهر والفلقتين.',
    hint: 'النظافة الكاملة والزيت الدافئ يزيلان أي تردد نفسي فوراً.',
    accentHex: '#BA1D58',
  },
  {
    id: 'card-w-8',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'مثلث العجز والخصر',
    prompt: 'ركّزا اللعب دقيقةً كاملة على باطن الفخذين وأسفل الظهر بلمساتٍ متقطعة تقترب من المركز ثم تبتعد.',
    hint: 'التشويق القريب من البؤرة يرفع الشوق لأقصاه.',
    accentHex: '#B4226A',
  },
  {
    id: 'card-w-9',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'الوسادة وزاوية الانسجام',
    prompt: 'جرّبا الليلة تعديل الوضعية المعتادة بوسادة رفيعة تحت البطن أو الورك وملاحظة الفارق في عمق الإحساس.',
    hint: 'تبديل ثلاثة سنتيمترات في الارتفاع يضاعف التقاء الأعصاب.',
    accentHex: '#BA1D58',
  },
  {
    id: 'card-w-10',
    tier: 'warm',
    tierLabel: 'جرأة متوسطة',
    title: 'نور الشموع أمام المرآة',
    prompt: 'بدلاً من الظلام الدامس، أشعلا شمعة جانبية واحدة لتشاهدا تفاعل الجسد ونظرة الافتتان في عيني الشريك.',
    hint: 'الإضاءة العنبرية تبرز الجمال وتطفئ القلق.',
    accentHex: '#B4226A',
  },

  // Velvet / High Boldness (10)
  {
    id: 'card-v-1',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'طلب مباشر بلا لفّ ولا تلميح',
    prompt: 'سمّيا بجرأة تامة وبدون مواربة لمسةً، موضِعاً، أو سرعةً تشتهيانها الليلة بالوصف الصريح والدقيق.',
    hint: 'أقصر طريق إلى الذروة الحقيقية هو حذف التخمين بالكامل.',
    accentHex: '#A61C57',
  },
  {
    id: 'card-v-2',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'ميثاق الأمان والانطلاق الكامل',
    prompt: 'ثبّتا كلمة أمان فورية («حرير» أو «أبطِئ») تعني الاحتواء الفوري؛ وبمجرد ضمانها اختارا بنداً جريئاً يختبر حدودكما الخضراء.',
    hint: 'الأمان الصلب هو التصريح الذي يطلق أقصى مستويات الجرأة.',
    accentHex: '#A61C57',
  },
  {
    id: 'card-v-3',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'استحضار مشهد من الخيال السري',
    prompt: 'اختارا مشهداً خيالياً كاملاً لتلعبا أدواره الليلة داخل غرفتكما — «الاستعراض الواثق أمام المرآة»، «جلسة مساج بالزيت الدافئ بعينين معصوبتين»، أو «ليلة الأوامر الحارة المتبادلة» — وابدآ خطوته الأولى الآن.',
    hint: 'الدوبامين يقفز في الدماغ بمجرّد كسر المألوف واستعارة خيال مشترك.',
    accentHex: '#9E194D',
  },
  {
    id: 'card-v-4',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'التناغم المزدوج في اللحظة الواحدة',
    prompt: 'اجمعا بين مسارين معاً في التوقيت نفسه: ثبات على البظر من الأمام مع كفٍّ مزلّقة دافئة أو لمسة خارجية من الخلف — استمتعا بتلاقي النهايات العصبية الحسية لكليكما.',
    hint: 'التجمع العصبي بين الجبهتين يضاعف متعة المرأة والرجل معاً في ذروة واحدة.',
    accentHex: '#A61C57',
  },
  {
    id: 'card-v-5',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'الختام الذي يشعل الجوع للعودة',
    prompt: 'صمّما طقس الربع ساعة التالية بعد الذروة: عناق متلاحم، غزل جريء يصف أجمل لحظة، ودفء يحمي الأعصاب.',
    hint: 'الاحتواء الواعي بعد ليلةٍ عاصفة يحوّل الجرأة إلى إدمانٍ دافئ.',
    accentHex: '#9E194D',
  },
  {
    id: 'card-v-6',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'وعد التنفيذ هذا الأسبوع',
    prompt: 'يختار أحدكما طلباً جريئاً من الميثاق الأخضر يلتزم الشريك بتنفيذه بكامل الاهتمام والبطء خلال هذا الأسبوع.',
    hint: 'أرسلا الوعد في الدردشة الخاصة الآن لتثبيت الموعد.',
    accentHex: '#A61C57',
  },
  {
    id: 'card-v-7',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'تاج الملكة الآمرة لـ ١٥ دقيقة',
    prompt: 'يتخلّى الشريك عن المبادرة ربع ساعة كاملة، بينما تقودين أنتِ كل لمسة وزاوية وضغطة بإشاراتكِ وكلماتكِ الصريحة فقط.',
    hint: 'لا يتحرّك إلا بإذنكِ؛ راقبي كيف يضاعف تحكّمكِ حرارتكما معاً.',
    accentHex: '#9E194D',
  },
  {
    id: 'card-v-8',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'الوشاح الحريري وفقدان التوقّع',
    prompt: 'عصابة عين ناعمة من الحرير لمدة ٥ دقائق يستقبل فيها أحدكما لمساتٍ متقلّبة بين الزفير الدافئ، الزيت، والقبلات البطيئة.',
    hint: 'تعتيم البصر يشحذ حاسة اللمس والسمع إلى أقصى درجة.',
    accentHex: '#A61C57',
  },
  {
    id: 'card-v-9',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'كسر صمت الصوت والأنفاس',
    prompt: 'تعاهدا الليلة على عدم كتم أي تنهيدة أو تأوّه حقيقي أو عبارة وصفٍ صريحة لما يُذيبكما أثناء القمة.',
    hint: 'الصوت المسموع يشعل الشريك أكثر من ألف حركة صامتة.',
    accentHex: '#9E194D',
  },
  {
    id: 'card-v-10',
    tier: 'velvet',
    tierLabel: 'جرأة عالية',
    title: 'مفاجأة التباين الحراري',
    prompt: 'مرّرا قماشاً دافئاً مبللاً أو زيتاً ساخناً تتبعه لمسة برودةٍ عابرة أسفل الظهر والرقبة ثم قبلة عميقة فوراً.',
    hint: 'تباين الحرارة يوقظ النهايات العصبية ويضاعف القشعريرة.',
    accentHex: '#A61C57',
  },
];

export const DIALOGUE_TOPICS: DialogueTopicItem[] = [
  {
    id: 'topic-1',
    category: 'الأمان والثقة',
    title: 'مساحة البوح بدون خوف من الحكم',
    prompt: 'متى تشعر/تشعرين بأعلى قدر من الأمان للبوح بأكثر رغباتكِ/رغباتك جرأة دون خوف من سوء فهم أو برود؟',
    followUp: 'ما أول إشارة تُشعرك أن شريكك يحتضن صراحتك بشغف وتقدير؟',
    accentHex: '#C42264',
  },
  {
    id: 'topic-2',
    category: 'اللغة والمبادرة',
    title: 'اختصار المسافة بالإشارة الصريحة',
    prompt: 'ما التلميح الصامت الذي يضيع بيننا غالباً، وكيف نستبدله بطلب واضح مريح ومغري؟',
    followUp: 'أيهما يرفع حرارتك أكثر: الهمس الجريء بالأذن أم توجيه اليد مباشرة للموضع المشتاق؟',
    accentHex: '#D6286C',
  },
  {
    id: 'topic-3',
    category: 'الثقة بالنفس',
    title: 'سقوط الخجل من تفاصيل الجسد',
    prompt: 'ما النظرة أو الكلمة التي تذيب أي تردّد داخلك تجاه انحناءات جسدك تحت الضوء الخافت؟',
    followUp: 'هل توجد إضاءة شمعية أو لمسة إعجاب تجعلك تتباهى/تتباهين بجسدك دون غطاء؟',
    accentHex: '#B4226A',
  },
  {
    id: 'topic-4',
    category: 'إيقاع الحياة',
    title: 'اختطاف ساعة خاصة خارج الضجيج',
    prompt: 'كيف نحمي أمسية كاملة أسبوعياً من استنزاف الهواتف والمهام كي تدخل الغرفة بطاقة لعب واشتهاء؟',
    followUp: 'ما الطقس السريع الذي يفصل رأسينا عن تعب النهار خلال عشر دقائق فقط؟',
    accentHex: '#C42264',
  },
  {
    id: 'topic-5',
    category: 'الشغف والتجدد',
    title: 'كسر التكرار المعتاد بشرارةٍ حقيقية',
    prompt: 'ما التفصيل المفقود الذي إذا أضفناه إلى غرفتنا انقلبت الليلة من واجب معتاد إلى مغامرة ساخنة؟',
    followUp: 'اختارا فكرة واحدة جريئة لتجربتها هذا الأسبوع من دون تأجيل.',
    accentHex: '#A61C57',
  },
  {
    id: 'topic-6',
    category: 'التوقعات',
    title: 'ما تغيّر في خريطة اشتهائنا',
    prompt: 'كيف نضجَت رغباتكِ/رغباتك وتبدّل إيقاع لذّتك مقارنة ببداية الزواج؟ وما الذي صار يثيرك أكثر الآن؟',
    followUp: 'ما المعلومة الدقيقة عن لمسك أو سرعتك التي تود أن يتقنها شريكك من الليلة؟',
    accentHex: '#D6286C',
  },
  {
    id: 'topic-7',
    category: 'الحدود والوضوح',
    title: 'ميثاق الألوان: الأخضر والأصفر والأحمر',
    prompt: 'كيف نستخدم لغة الألوان أو الإبطاء الفوري لنجرّب أشياء جديدة بجرأة كاملة دون أن يخشى أحدنا إحراج الآخر؟',
    followUp: 'ما البديل الممتع الجاهز إذا احتاج أحدنا التوقّف أو الإبطاء في لحظة معينة؟',
    accentHex: '#B4226A',
  },
  {
    id: 'topic-8',
    category: 'الحواس والجو',
    title: 'تفاصيل تُوقظ الشهوة قبل أول لمسة',
    prompt: 'ما أكثر ٣ محفزات حسية (زيت دافئ، عطر معين، حرير، أو دش ساخن معاً) تشعل استعدادكما فوراً؟',
    followUp: 'كيف نجهّز اثنين منها في خمس دقائق قبل أمسيتنا القادمة؟',
    accentHex: '#C42264',
  },
  {
    id: 'topic-9',
    category: 'الامتنان',
    title: 'تفصيل أذابك في الشريك مؤخراً',
    prompt: 'اذكرا لمسةً أو تصرفاً جريئاً من الشريك أشعركما باشتهاء استثنائي ولم تصفاه له بكل تفاصيله بعد.',
    followUp: 'صِفا أثر تلك اللحظة على جسدكما في الدردشة المشفّرة الآن.',
    accentHex: '#D6286C',
  },
  {
    id: 'topic-10',
    category: 'المستقبل القريب',
    title: 'سيناريو أمسية «الجناح السري بالبيت»',
    prompt: 'لو حوّلنا غرفة نومنا الليلة إلى جناح عسلٍ منعزلٍ بإضاءةٍ كهرمانية وشموعٍ وعطورٍ جريئة، ما الدور، اللباس، واللعبة الأولى التي تبدآن بها معاً؟',
    followUp: 'من يقود الدعوة النهارية ومن يجهّز أجواء الغرفة؟',
    accentHex: '#A61C57',
  },
  {
    id: 'topic-11',
    category: 'التمهيد المستمر',
    title: 'مداعبة اليوم قبل لقاء الليل',
    prompt: 'ما اللمسات الخاطفة أو الرسائل المشاغبة خلال النهار التي تجعلك تدخل الليل نصف مشتعلٍ مسبقاً؟',
    followUp: 'اتفقا على إشارة أو رسالة ظهراً تشعل خيالكما قبل النوم بساعات.',
    accentHex: '#C42264',
  },
  {
    id: 'topic-12',
    category: 'الفضول المشترك',
    title: 'مواجهة أكثر عالم أثار تساؤلكما',
    prompt: 'أيّ من عوالم الأسئلة أو أعداد المجلة حرّك بداخلكما أكبر قدر من الفضول، الدهشة، أو الجرأة المكبوتة؟',
    followUp: 'افتحا عدده أو ميثاقه الآن واكتشفا نقطة مشتركة لم تتحدثا عنها من قبل.',
    accentHex: '#B4226A',
  },
  {
    id: 'topic-13',
    category: 'الخيال السري',
    title: 'مكتبة المشاهد المحرّكة للشغف',
    prompt: 'أيّ سيناريو خيالي يأسرك أكثر هذه الفترة: الاستعراض الجريء تحت نور المرآة، مساج زيتي بعينين معصوبتين، تبادل أدوار القيادة والتسليم الموثوق، أم تحدّي الهمس الصريح في العتمة؟',
    followUp: 'اختارا تفصيلاً واحداً من الخيال الأعلى حرارة لتطبيقه الليلة دون تأجيل.',
    accentHex: '#9E194D',
  },
  {
    id: 'topic-14',
    category: 'تبادل الأدوار',
    title: 'رقصة السيادة والاستسلام الآمن',
    prompt: 'هل يأسرك هذه الفترة أن تقود أنت تفاصيل الأمسية بأوامرك، أم أن تسلّم القيادة بالكامل وتستسلم بين يدي الشريك؟',
    followUp: 'ما أكثر جملة «أمر لطيف» أو «تسليم موثوق» تشعرك بالقشعريرة؟',
    accentHex: '#A61C57',
  },
  {
    id: 'topic-15',
    category: 'الصوت والكلمات',
    title: 'قاموس الكلمات الساخنة المقبولة',
    prompt: 'ما الألفاظ والصفات الصريحة التي تذيبك وتضاعف حرارتك في الفراش مقابل العبارات التي لا تروقك؟',
    followUp: 'سمّيا ثلاث كلمات خضراء تزيد الأدرينالين بلا إحراج حين تُهمس في العتمة.',
    accentHex: '#9E194D',
  },
  {
    id: 'topic-16',
    category: 'اللمس المتناغم',
    title: 'خريطة النقاط الصامتة والأعصاب الكثيفة',
    prompt: 'ما أمتع المناطق الغنية بالأعصاب الحسية في جسدك (كالفرج، جسر العجان، الطوق الخلفي المزلّق، أو باطن الفخذين) التي تشتاق لاكتشاف لذّتها ببطء ودفء؟',
    followUp: 'صف للشريك نوع اللمسة والمُزلق والإيقاع الذي يحوّل هذه الأعصاب إلى موجة نشوة صافية لكما.',
    accentHex: '#B4226A',
  },
  {
    id: 'topic-17',
    category: 'النور والمرآة',
    title: 'كسر الظلام الدامس والنظر المباشر',
    prompt: 'ما درجة الإضاءة أو وجود المرآة التي تكسر توترك وتزيد افتتانك بمراقبة تفاعل شريكك مع جسدك؟',
    followUp: 'هل تجرّبان الليلة الحفاظ على تواصل العينين دقيقة كاملة أثناء الاقتراب؟',
    accentHex: '#C42264',
  },
  {
    id: 'topic-18',
    category: 'التوقيت والإيقاع',
    title: 'إدارة الذروة والتشويق المقصود',
    prompt: 'هل يمتعك التريّث وتأجيل القمة لدقائق من أجل رعشة أشد انفجاراً، أم الوصول السريع ثم جولة دافئة ثانية؟',
    followUp: 'ما الإشارة التي تخبران بها بعضكما عند لحظة القرب القصوى: «لا تغيّر السرعة الآن»؟',
    accentHex: '#A61C57',
  },
  {
    id: 'topic-19',
    category: 'الخصوصية والنظافة',
    title: 'طقوس التحضير التي تضاعف الجسارة',
    prompt: 'ما خطوة التهيئة والنظافة الدافئة التي بمجرّد أن تتم تسقط معها كل تحفظاتك في اللمس الفموي والخلفي؟',
    followUp: 'اجعلا هذه التهيئة جزءاً محبّباً من اللعب لا عبئاً منفصلاً عنه.',
    accentHex: '#B4226A',
  },
  {
    id: 'topic-20',
    category: 'ما بعد الذروة',
    title: 'حراسة القلب في الدقائق العشر الأخيرة',
    prompt: 'بعد أن تهدأ العاصفة، ما الذي يجعلك تشعر أن جريئتك صِينَت بالمحبة وأن روحكِ/روحك أقرب مما كانت؟',
    followUp: 'اتفقا على قاعدة ثابتة لا تُنسى لطقس الاحتضان والغزل بعد كل ليلة ساخنة.',
    accentHex: '#9E194D',
  },
];

export const EVENING_CHALLENGES: EveningChallengeItem[] = [
  {
    id: 'chal-1',
    title: 'دقيقة الغزل المصغي بلا مقاطعة',
    prompt: 'يهمس أحدكما لمدة ٦٠ ثانية بكل ما افتتنه في جسد الآخر وروحه هذا الأسبوع دون أن يردّ الآخر سوى بابتسامة وقبلة.',
    durationSec: 60,
    rewardNote: 'يطفئ الدفاعات النفسية ويرفع القبول المتبادل فوراً.',
    accentHex: '#D6286C',
  },
  {
    id: 'chal-2',
    title: 'تحدّي العيون المعلّقة',
    prompt: 'اجلسا متلاصقين ونفّذا ٤٥ ثانية من التحديق الصامت القريب في العيون والشفتين دون كلام أو ضحك متوتر.',
    durationSec: 45,
    rewardNote: 'يشحن الهواء بينكما بكهرباء النظرة المباشرة.',
    accentHex: '#B4226A',
  },
  {
    id: 'chal-3',
    title: 'تحويل الغرفة إلى جناح خاص',
    prompt: 'في ١٢٠ ثانية: أطفئا نور السقف، أشعلا شمعة، وأخرجا زيتاً دافئاً ووشاحاً حريرياً وأغلقا الباب بالمفتاح.',
    durationSec: 120,
    rewardNote: 'مسرح الإضاءة الخافتة يعلن بدء وقت اللعب الخالص.',
    accentHex: '#C42264',
  },
  {
    id: 'chal-4',
    title: 'عناق الزفير والارتخاء العميق',
    prompt: 'احتضان جلدي دافئ لـ ٦٠ ثانية مع توحيد الشهيق والزفير البطيء حتى ترتخي عضلات الكتفين والفك والحوض تماماً.',
    durationSec: 60,
    rewardNote: 'يهيّئ الأعصاب لتقبّل أعمق درجات اللمس.',
    accentHex: '#A61C57',
  },
  {
    id: 'chal-5',
    title: 'رسالة الاشتهاء الصريحة',
    prompt: 'خلال ٩٠ ثانية يكتب كل منكما للآخر داخل الدردشة الخاصة تفصيلاً جريئاً يشتهي حدوثه بعد إطفاء الشاشة مباشرة.',
    durationSec: 90,
    rewardNote: 'كسر جليد الطلب الصريح عبر الكتابة ثم قراءته معاً.',
    accentHex: '#D6286C',
  },
  {
    id: 'chal-6',
    title: 'قراءة الخريطة المخفية',
    prompt: 'خلال ٩٠ ثانية يخمن الزوج تفضيل زوجته في آخر بطاقة أو عالم أجابته، وإذا أصاب يفوز بقيادة الدقيقة التالية.',
    durationSec: 90,
    rewardNote: 'يمزج روح المنافسة الحلوة مع معرفة احتياجات الشريك.',
    accentHex: '#B4226A',
  },
  {
    id: 'chal-7',
    title: 'جلسة مساج الخصر والفلقتين',
    prompt: 'ثلاث دقائق كاملة من الضغط المتدرّج الدافئ بالزيت على أسفل الظهر والفلقتين مع توجيه مستوى الضغط صوتياً بوضوح.',
    durationSec: 180,
    rewardNote: 'توزيع الدفء في الحوض قبل أي لمسة أمامية أو خلفية.',
    accentHex: '#C42264',
  },
  {
    id: 'chal-8',
    title: 'قائمة الأماني الثلاث الجريئة',
    prompt: 'خلال ١٢٠ ثانية يبوح كل منكما بثلاث رغبات خاصة يتمنى تجربتها في لياليكما القادمة وتحدّدان أقربها تنفيذاً.',
    durationSec: 120,
    rewardNote: 'خارطة شغف مشتركة بلا خوف ولا تأجيل.',
    accentHex: '#A61C57',
  },
  {
    id: 'chal-9',
    title: 'دقيقتا اللمس المعصوب بالحرير',
    prompt: 'يضع أحدكما وشاحاً حريرياً رخوة على عينيه ١٢٠ ثانية بينما يتناوب الآخر بين أنفاس ساخنة، ريشة/حرير، وقبلات متفرقة.',
    durationSec: 120,
    rewardNote: 'يضاعف الترقّب ويسقط المراقبة البصرية تماماً.',
    accentHex: '#9E194D',
  },
  {
    id: 'chal-10',
    title: 'قاعدة الدوران حول المركز',
    prompt: 'دقيقتان كاملتان من القبلات والمداعبة لباطن الفخذين والظهر والمؤخرة مع منع لمس المركز المباشر حتى نهاية المؤقت.',
    durationSec: 120,
    rewardNote: 'يبني جوعاً جسدياً لذيذاً يجعل كل لمسة بعده متفجّرة.',
    accentHex: '#B4226A',
  },
  {
    id: 'chal-11',
    title: 'مؤقت الهمس الصريح في الأذن',
    prompt: '٦٠ ثانية يهمس فيها أحدكما في أذن الآخر بأجرأ ما يفتنه في هذه اللحظة بنبرةٍ خافتة ومبحوحة مع احتضان من الخلف.',
    durationSec: 60,
    rewardNote: 'يوقظ السمع الحار ويكسر صمت الفراش التقليدي.',
    accentHex: '#A61C57',
  },
  {
    id: 'chal-12',
    title: 'السباق العكسي: البطء التام',
    prompt: 'ثلاث دقائق يتعهّد فيها الطرفان بأبطأ إيقاع ممكن؛ كل حركة لمس أو قبلة تستغرق ضعف وقتها المعتاد بلا استعجال.',
    durationSec: 180,
    rewardNote: 'يعمّق الحضور الحسي ويمنح الأعصاب متسعاً للاشتعال.',
    accentHex: '#C42264',
  },
  {
    id: 'chal-13',
    title: 'جولة تاج القيادة للملكة',
    prompt: 'ثلاث دقائق تقود فيها الزوجة حركة الشريك بالقول والإشارة فقط: أين توضع يده، بأي ضغط، وبأي سرعة يتحرك.',
    durationSec: 180,
    rewardNote: 'تدريب عملي مثير على الطلب الواثق والتناغم الدقيق.',
    accentHex: '#9E194D',
  },
  {
    id: 'chal-14',
    title: 'التباين الحراري: دفء وبرودة',
    prompt: '٩٠ ثانية من التناوب اللطيف بين تمريرة دافئة بالزيت على الرقبة والظهر، تليها لمسة برودة عابرة ثم قبلة ساخنة فوراً.',
    durationSec: 90,
    rewardNote: 'يشحن المستقبلات الجلدية بقشعريرة مضاعفة.',
    accentHex: '#B4226A',
  },
  {
    id: 'chal-15',
    title: 'دقيقة المرآة ونور الشمعتين',
    prompt: 'دقيقة ونصف أمام إضاءة عنبرية هادئة أو مرآة قريبة لتتبّع تلاحم الأيدي والنظرات دون اختباء تحت الملاءة.',
    durationSec: 90,
    rewardNote: 'يعزز الثقة البصرية ويزيل حياء التستر المبالغ فيه.',
    accentHex: '#A61C57',
  },
  {
    id: 'chal-16',
    title: 'طقس السكينة بعد العاصفة',
    prompt: 'بعد ذروة الليلة، التزما بـ ١٨٠ ثانية من الالتصاق الصامت والتنفس الدافئ وكلمات الثناء التي ترسّخ الأمان.',
    durationSec: 180,
    rewardNote: 'يثبّت ذاكرة النشوة بالأمان ويفتح شهية الأمسية التالية.',
    accentHex: '#D6286C',
  },
];

export interface DailyWhisperSuggestion {
  kind: 'realm' | 'interactive';
  modeId: 'mode-questions' | 'mode-cards' | 'mode-dialogue' | 'mode-challenges';
  realmId?: string;
  setId?: string;
  itemId?: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
}

export interface EveningThreadRecommendation {
  id: string;
  modeId: 'mode-cards' | 'mode-dialogue' | 'mode-challenges';
  itemId: string;
  title: string;
  badge: string;
  reason: string;
  accentHex: string;
  sourceRealmId?: string;
  sourceRealmTitle?: string;
}

interface RealmThreadAffinity {
  cardId: string;
  topicId: string;
  challengeId: string;
}

const REALM_THREAD_AFFINITIES: Record<string, RealmThreadAffinity> = {
  a01: { cardId: 'card-g-1', topicId: 'topic-1', challengeId: 'chal-1' },
  a02: { cardId: 'card-g-7', topicId: 'topic-4', challengeId: 'chal-4' },
  a03: { cardId: 'card-v-2', topicId: 'topic-7', challengeId: 'chal-6' },
  a04: { cardId: 'card-g-4', topicId: 'topic-5', challengeId: 'chal-1' },
  a05: { cardId: 'card-w-1', topicId: 'topic-6', challengeId: 'chal-12' },
  a06: { cardId: 'card-g-10', topicId: 'topic-11', challengeId: 'chal-5' },
  a07: { cardId: 'card-g-9', topicId: 'topic-3', challengeId: 'chal-15' },
  a08: { cardId: 'card-g-2', topicId: 'topic-8', challengeId: 'chal-2' },
  a09: { cardId: 'card-w-7', topicId: 'topic-19', challengeId: 'chal-3' },
  a10: { cardId: 'card-w-10', topicId: 'topic-8', challengeId: 'chal-3' },
  a11: { cardId: 'card-w-10', topicId: 'topic-17', challengeId: 'chal-15' },
  a12: { cardId: 'card-v-9', topicId: 'topic-15', challengeId: 'chal-11' },
  a13: { cardId: 'card-w-8', topicId: 'topic-16', challengeId: 'chal-7' },
  a14: { cardId: 'card-w-2', topicId: 'topic-19', challengeId: 'chal-10' },
  a15: { cardId: 'card-w-9', topicId: 'topic-18', challengeId: 'chal-12' },
  a16: { cardId: 'card-w-9', topicId: 'topic-16', challengeId: 'chal-7' },
  a17: { cardId: 'card-v-4', topicId: 'topic-18', challengeId: 'chal-10' },
  a18: { cardId: 'card-v-1', topicId: 'topic-7', challengeId: 'chal-8' },
  a19: { cardId: 'card-v-7', topicId: 'topic-14', challengeId: 'chal-13' },
  a20: { cardId: 'card-v-3', topicId: 'topic-13', challengeId: 'chal-9' },
  a21: { cardId: 'card-v-7', topicId: 'topic-2', challengeId: 'chal-13' },
  a22: { cardId: 'card-v-10', topicId: 'topic-11', challengeId: 'chal-14' },
  a23: { cardId: 'card-v-5', topicId: 'topic-20', challengeId: 'chal-16' },
  a24: { cardId: 'card-v-8', topicId: 'topic-10', challengeId: 'chal-8' },
};

/**
 * خلط ذكي لا يكرّر البطاقات أو المحاور أو التحديات قبل استنفاد العناصر غير المجربة في القائمة الحالية.
 */
export function pickSmartShuffleIndex<T extends { id: string }>({
  items,
  currentIndex,
  seenIds = [],
  sessionVisitedIds,
  randomFn = Math.random,
}: {
  items: readonly T[];
  currentIndex: number;
  seenIds?: readonly string[];
  sessionVisitedIds?: ReadonlySet<string>;
  randomFn?: () => number;
}): { nextIndex: number; resetSessionVisited: boolean } {
  const total = items.length;
  if (total <= 1) {
    return { nextIndex: 0, resetSessionVisited: false };
  }
  const safeCurrent = ((currentIndex % total) + total) % total;
  const seenSet = new Set(seenIds);
  const visitedSet = sessionVisitedIds ?? new Set<string>();

  const unseenUnvisited: number[] = [];
  const unvisited: number[] = [];
  const fallbackPool: number[] = [];

  for (let i = 0; i < total; i += 1) {
    if (i === safeCurrent) continue;
    const id = items[i].id;
    fallbackPool.push(i);
    if (!visitedSet.has(id)) {
      unvisited.push(i);
      if (!seenSet.has(id)) {
        unseenUnvisited.push(i);
      }
    }
  }

  const pickFrom = (pool: number[]): number => {
    const r = randomFn();
    const normalized = Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
    return pool[Math.floor(normalized * pool.length)] ?? (safeCurrent + 1) % total;
  };

  if (unseenUnvisited.length > 0) {
    return { nextIndex: pickFrom(unseenUnvisited), resetSessionVisited: false };
  }
  if (unvisited.length > 0) {
    return { nextIndex: pickFrom(unvisited), resetSessionVisited: false };
  }
  return {
    nextIndex: pickFrom(fallbackPool),
    resetSessionVisited: true,
  };
}

function findRealmBySetId(realms: GameRealm[], setId: string): GameRealm | undefined {
  for (const r of realms) {
    if (r.sets.some((s) => s.id === setId)) return r;
  }
  return undefined;
}

function buildThreadCandidate({
  modeId,
  itemId,
  reason,
  sourceRealm,
}: {
  modeId: 'mode-cards' | 'mode-dialogue' | 'mode-challenges';
  itemId: string;
  reason: string;
  sourceRealm?: GameRealm;
}): EveningThreadRecommendation | null {
  if (modeId === 'mode-cards') {
    const card = DARE_CARDS_DECK.find((c) => c.id === itemId);
    if (!card) return null;
    return {
      id: `thread-card-${card.id}`,
      modeId,
      itemId: card.id,
      title: card.title,
      badge: `بطاقة ${card.tierLabel}`,
      reason,
      accentHex: card.accentHex,
      sourceRealmId: sourceRealm?.id,
      sourceRealmTitle: sourceRealm?.title,
    };
  }
  if (modeId === 'mode-dialogue') {
    const topic = DIALOGUE_TOPICS.find((t) => t.id === itemId);
    if (!topic) return null;
    return {
      id: `thread-dialogue-${topic.id}`,
      modeId,
      itemId: topic.id,
      title: topic.title,
      badge: `حوار · ${topic.category}`,
      reason,
      accentHex: topic.accentHex,
      sourceRealmId: sourceRealm?.id,
      sourceRealmTitle: sourceRealm?.title,
    };
  }
  const challenge = EVENING_CHALLENGES.find((c) => c.id === itemId);
  if (!challenge) return null;
  return {
    id: `thread-challenge-${challenge.id}`,
    modeId,
    itemId: challenge.id,
    title: challenge.title,
    badge: 'تحدي مساء مؤقت',
    reason,
    accentHex: challenge.accentHex,
    sourceRealmId: sourceRealm?.id,
    sourceRealmTitle: sourceRealm?.title,
  };
}

function isInteractiveItemDone(
  progress: GameProgress,
  modeId: 'mode-cards' | 'mode-dialogue' | 'mode-challenges',
  itemId: string
): boolean {
  if (modeId === 'mode-cards') {
    return (progress.modeProgress.cards.drawnCardIds ?? []).includes(itemId);
  }
  if (modeId === 'mode-dialogue') {
    return progress.modeProgress.dialogue.discussedTopicIds.includes(itemId);
  }
  return progress.modeProgress.challenges.completedChallengeIds.includes(itemId);
}

/**
 * محرك «خيط الأمسية»: يربط تفاعل الزوجين داخل العوالم العشرين بالبطاقات والمحاور والتحديات المناسبة بلا تكرار أو ذكاء اصطناعي خارجي.
 */
export function getEveningThreadRecommendations(
  progress: GameProgress,
  realms: GameRealm[],
  options?: {
    activeRealmId?: string;
    excludeModeId?: 'mode-cards' | 'mode-dialogue' | 'mode-challenges';
    limit?: number;
  }
): EveningThreadRecommendation[] {
  const limit = Math.max(1, options?.limit ?? 3);
  const excludeModeId = options?.excludeModeId;
  const answersMap =
    progress.role === 'husband' ? progress.partnerSnapshot.answersBySet : progress.answersBySet;

  const results: EveningThreadRecommendation[] = [];
  const dedupe = new Set<string>();

  const tryPush = (candidate: EveningThreadRecommendation | null) => {
    if (!candidate) return;
    if (excludeModeId && candidate.modeId === excludeModeId) return;
    const key = `${candidate.modeId}:${candidate.itemId}`;
    if (dedupe.has(key)) return;
    dedupe.add(key);
    results.push(candidate);
  };

  const pickBestForAffinity = (
    affinity: RealmThreadAffinity,
    modeOrder: ('mode-dialogue' | 'mode-cards' | 'mode-challenges')[],
    reason: string,
    sourceRealm?: GameRealm
  ) => {
    const idForMode = (m: 'mode-dialogue' | 'mode-cards' | 'mode-challenges') =>
      m === 'mode-cards'
        ? affinity.cardId
        : m === 'mode-dialogue'
          ? affinity.topicId
          : affinity.challengeId;

    // Prefer an item not yet completed/drawn
    for (const m of modeOrder) {
      if (m === excludeModeId) continue;
      const targetId = idForMode(m);
      if (!isInteractiveItemDone(progress, m, targetId)) {
        tryPush(buildThreadCandidate({ modeId: m, itemId: targetId, reason, sourceRealm }));
        if (results.length >= limit) return;
      }
    }
    for (const m of modeOrder) {
      if (m === excludeModeId) continue;
      tryPush(buildThreadCandidate({ modeId: m, itemId: idForMode(m), reason, sourceRealm }));
      if (results.length >= limit) return;
    }
  };

  // 1. Explicit active realm (e.g. from CompletionScreen)
  if (options?.activeRealmId) {
    const activeRealm = realms.find((r) => r.id === options.activeRealmId);
    const affinity = activeRealm ? REALM_THREAD_AFFINITIES[activeRealm.id] : undefined;
    if (activeRealm && affinity) {
      pickBestForAffinity(
        affinity,
        ['mode-cards', 'mode-dialogue', 'mode-challenges'],
        `امتداد عملي من عالم «${activeRealm.title}» لتطبيق الفكرة الليلة.`,
        activeRealm
      );
      if (results.length >= limit) return results.slice(0, limit);
    }
  }

  // 2. "نجرّبها معاً" reactions point directly toward action cards / evening challenges
  const reactionEntries = Object.entries(progress.questionReactions ?? {}).sort(
    (a, b) => b[1].updatedAt - a[1].updatedAt || a[0].localeCompare(b[0])
  );
  for (const [key, rec] of reactionEntries) {
    if (rec.reaction !== 'plan-together') continue;
    const setId = key.split('::')[0] ?? '';
    const realm = findRealmBySetId(realms, setId);
    const affinity = realm ? REALM_THREAD_AFFINITIES[realm.id] : undefined;
    if (realm && affinity) {
      pickBestForAffinity(
        affinity,
        ['mode-cards', 'mode-challenges', 'mode-dialogue'],
        `خيط مبني على تفاعل «نجرّبها معاً» في «${realm.title}».`,
        realm
      );
      if (results.length >= limit) return results.slice(0, limit);
    }
  }

  // 3. Prediction discoveries (0 overlap between guess & actual picks) invite gentle dialogue
  const predictionEntries = Object.entries(progress.partnerPredictions ?? {}).sort(
    (a, b) => b[1].updatedAt - a[1].updatedAt || a[0].localeCompare(b[0])
  );
  for (const [key, pred] of predictionEntries) {
    const [setId, questionId] = key.split('::');
    if (!setId || !questionId) continue;
    const actual = answersMap[setId]?.[questionId] ?? [];
    if (actual.length === 0 || pred.guessedOptionIds.length === 0) continue;
    const hasOverlap = pred.guessedOptionIds.some((id) => actual.includes(id));
    if (hasOverlap) continue;
    const realm = findRealmBySetId(realms, setId);
    const affinity = realm ? REALM_THREAD_AFFINITIES[realm.id] : undefined;
    if (realm && affinity) {
      pickBestForAffinity(
        affinity,
        ['mode-dialogue', 'mode-cards', 'mode-challenges'],
        `محور حوار يكشف تفاصيل جديدة بعد «اكتشاف جديد» في «${realm.title}».`,
        realm
      );
      if (results.length >= limit) return results.slice(0, limit);
    }
  }

  // 4. Answered realms bridge
  for (const realm of realms) {
    const hasAnswered = realm.sets.some((s) =>
      Object.values(answersMap[s.id] ?? {}).some((arr) => arr.length > 0)
    );
    if (!hasAnswered) continue;
    const affinity = REALM_THREAD_AFFINITIES[realm.id];
    if (!affinity) continue;
    pickBestForAffinity(
      affinity,
      ['mode-dialogue', 'mode-cards', 'mode-challenges'],
      `امتداد مترابط مع إجاباتكما في عالم «${realm.title}».`,
      realm
    );
    if (results.length >= limit) return results.slice(0, limit);
  }

  // 5. Fallback to first unseen interactive item across non-excluded modes
  const unseenTopic = DIALOGUE_TOPICS.find(
    (t) => !progress.modeProgress.dialogue.discussedTopicIds.includes(t.id)
  );
  if (unseenTopic) {
    tryPush(
      buildThreadCandidate({
        modeId: 'mode-dialogue',
        itemId: unseenTopic.id,
        reason: 'محور حوار دافئ لم يُطرح بعد لفتح أمسية متّزنة.',
      })
    );
  }
  const unseenCard = DARE_CARDS_DECK.find(
    (c) => !(progress.modeProgress.cards.drawnCardIds ?? []).includes(c.id)
  );
  if (unseenCard) {
    tryPush(
      buildThreadCandidate({
        modeId: 'mode-cards',
        itemId: unseenCard.id,
        reason: 'بطاقة جرأة جديدة تمنح الأمسية إيقاعاً متجدداً.',
      })
    );
  }
  const unseenChallenge = EVENING_CHALLENGES.find(
    (c) => !progress.modeProgress.challenges.completedChallengeIds.includes(c.id)
  );
  if (unseenChallenge) {
    tryPush(
      buildThreadCandidate({
        modeId: 'mode-challenges',
        itemId: unseenChallenge.id,
        reason: 'تحدٍ مؤقت قصير يصنع لحظة حضور مشتركة.',
      })
    );
  }

  return results.slice(0, limit);
}

export function getDailyWhisperSuggestion(
  progress: GameProgress,
  realms: GameRealm[],
  updatedSetIds: string[] = [],
  now = new Date()
): DailyWhisperSuggestion {
  const daySeed =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();

  if (progress.role === 'husband' && updatedSetIds.length > 0) {
    const firstUpdatedId = updatedSetIds[0];
    for (const r of realms) {
      const match = r.sets.find((s) => s.id === firstUpdatedId);
      if (match) {
        return {
          kind: 'realm',
          modeId: 'mode-questions',
          realmId: r.id,
          setId: match.id,
          badge: 'همسة الليلة · وصلت الآن',
          title: `اقرأ جديد ${progress.partnerSnapshot.partnerName} في «${r.title}»`,
          subtitle: `${match.title} — اختيارات محدّثة بانتظار توقّعك وانطباعك.`,
          ctaLabel: 'استعراض الآن',
        };
      }
    }
  }

  const threads = getEveningThreadRecommendations(progress, realms, { limit: 3 });
  const hasContextualSignal =
    Object.values(progress.questionReactions ?? {}).some((r) => r.reaction === 'plan-together') ||
    Object.keys(progress.partnerPredictions ?? {}).length > 0 ||
    Object.keys(
      progress.role === 'husband' ? progress.partnerSnapshot.answersBySet : progress.answersBySet
    ).length > 0;

  if (hasContextualSignal && threads.length > 0 && daySeed % 2 === 1) {
    const pickedThread = threads[daySeed % threads.length] ?? threads[0];
    return {
      kind: 'interactive',
      modeId: pickedThread.modeId,
      itemId: pickedThread.itemId,
      badge: `خيط الأمسية · ${pickedThread.badge}`,
      title: pickedThread.title,
      subtitle: pickedThread.reason,
      ctaLabel:
        pickedThread.modeId === 'mode-cards'
          ? 'افتح البطاقة'
          : pickedThread.modeId === 'mode-dialogue'
            ? 'فتح المحور'
            : 'معاينة التحدي',
    };
  }

  const slot = daySeed % 4;
  if (slot === 1) {
    const drawnSet = new Set(progress.modeProgress.cards.drawnCardIds ?? []);
    const unseenCards = DARE_CARDS_DECK.filter((c) => !drawnSet.has(c.id));
    const pool = unseenCards.length > 0 ? unseenCards : DARE_CARDS_DECK;
    const card = pool[daySeed % pool.length];
    return {
      kind: 'interactive',
      modeId: 'mode-cards',
      itemId: card.id,
      badge: 'اقتراح الليلة · بطاقات الجرأة',
      title: card.title,
      subtitle: `${card.tierLabel} — جولة سحب سريعة بنبرة دافئة.`,
      ctaLabel: 'اسحب البطاقة',
    };
  }
  if (slot === 2) {
    const discussedSet = new Set(progress.modeProgress.dialogue.discussedTopicIds);
    const unseenTopics = DIALOGUE_TOPICS.filter((t) => !discussedSet.has(t.id));
    const pool = unseenTopics.length > 0 ? unseenTopics : DIALOGUE_TOPICS;
    const topic = pool[daySeed % pool.length];
    return {
      kind: 'interactive',
      modeId: 'mode-dialogue',
      itemId: topic.id,
      badge: 'اقتراح الليلة · همسات الحوار',
      title: topic.title,
      subtitle: `${topic.category} — حوار هادئ بلا استعجال.`,
      ctaLabel: 'فتح المحور',
    };
  }
  if (slot === 3) {
    const completedSet = new Set(progress.modeProgress.challenges.completedChallengeIds);
    const unseenChallenges = EVENING_CHALLENGES.filter((c) => !completedSet.has(c.id));
    const pool = unseenChallenges.length > 0 ? unseenChallenges : EVENING_CHALLENGES;
    const challenge = pool[daySeed % pool.length];
    return {
      kind: 'interactive',
      modeId: 'mode-challenges',
      itemId: challenge.id,
      badge: 'اقتراح الليلة · تحدي خفيف',
      title: challenge.title,
      subtitle: challenge.rewardNote,
      ctaLabel: 'معاينة التحدي',
    };
  }

  // Prefer an unanswered realm (Wife) or a realm with synced answers (Husband)
  const answersMap =
    progress.role === 'husband' ? progress.partnerSnapshot.answersBySet : progress.answersBySet;
  const candidateRealms = realms.filter((r) => {
    const answeredCount = r.sets.reduce(
      (sum, s) =>
        sum + Object.values(answersMap[s.id] ?? {}).filter((arr) => arr.length > 0).length,
      0
    );
    return progress.role === 'husband' ? answeredCount > 0 : answeredCount === 0;
  });
  const realmPool = candidateRealms.length > 0 ? candidateRealms : realms;
  const fallbackRealm = realmPool[daySeed % Math.max(1, realmPool.length)] ?? realms[0];
  return {
    kind: 'realm',
    modeId: 'mode-questions',
    realmId: fallbackRealm.id,
    setId: fallbackRealm.sets[0]?.id,
    badge: 'همسة الليلة · استكشاف',
    title:
      progress.role === 'husband'
        ? `تأمّل محور «${fallbackRealm.title}»`
        : `جولة هادئة في «${fallbackRealm.title}»`,
    subtitle: fallbackRealm.tagline,
    ctaLabel: progress.role === 'husband' ? 'فتح المحور' : 'استكشاف المحور',
  };
}

export interface CuratedEveningSessionPlan {
  realm: GameRealm;
  set: QuestionSet;
  question: GameQuestion | null;
  questionIndex: number;
  questionSource: 'tonight-highlight' | 'unpredicted-answer' | 'next-unanswered' | 'review';
  questionReason: string;
  topic: DialogueTopicItem;
  actionKind: 'card' | 'challenge';
  card: DareCardItem;
  challenge: EveningChallengeItem;
}

export function buildCuratedEveningSession(
  progress: GameProgress,
  realms: GameRealm[],
  now = new Date()
): CuratedEveningSessionPlan {
  const isHusband = progress.role === 'husband';
  const answersMap = isHusband ? progress.partnerSnapshot.answersBySet : progress.answersBySet;
  const predictions = progress.partnerPredictions ?? {};

  let pickedRealm: GameRealm = realms[0];
  let pickedSet: QuestionSet = realms[0].sets[0];
  let pickedQuestion: GameQuestion | null = realms[0]?.sets[0]?.questions[0] ?? null;
  let pickedIndex = 0;
  let questionSource: CuratedEveningSessionPlan['questionSource'] = 'review';
  let questionReason = pickedQuestion
    ? 'سؤال دافئ يفتح باب الحديث بينكما الليلة.'
    : 'هذه المحطة مهيّأة وجاهزة — يمكنكما الانتقال الآن إلى همسة الحوار أو تطبيق الأمسية.';

  let resolved = false;

  // 1. Prioritize Wife's tonightHighlight if present and valid
  if (progress.tonightHighlight) {
    const hl = progress.tonightHighlight;
    const r = realms.find((item) => item.id === hl.realmId);
    const s = r?.sets.find((item) => item.id === hl.setId);
    const qIdx = s ? s.questions.findIndex((item) => item.id === hl.questionId) : -1;
    if (r && s && qIdx >= 0) {
      const wifeAnswered = (answersMap[s.id]?.[s.questions[qIdx].id]?.length ?? 0) > 0;
      if (!isHusband || wifeAnswered) {
        pickedRealm = r;
        pickedSet = s;
        pickedQuestion = s.questions[qIdx];
        pickedIndex = qIdx;
        questionSource = 'tonight-highlight';
        questionReason = progress.tonightHighlight.note?.trim()
          ? `مُهدى من الشريكة: «${progress.tonightHighlight.note.trim()}»`
          : 'مُهدى خصيصاً لأمسية الليلة.';
        resolved = true;
      }
    }
  }

  // 2. Husband: find a synced answer not yet predicted
  if (!resolved && isHusband) {
    for (const r of realms) {
      for (const s of r.sets) {
        const setAnswers = answersMap[s.id] ?? {};
        for (let i = 0; i < s.questions.length; i += 1) {
          const q = s.questions[i];
          const picked = setAnswers[q.id] ?? [];
          const key = `${s.id}::${q.id}`;
          if (picked.length > 0 && !predictions[key]) {
            pickedRealm = r;
            pickedSet = s;
            pickedQuestion = q;
            pickedIndex = i;
            questionSource = 'unpredicted-answer';
            questionReason = `اختارت ${progress.partnerSnapshot.partnerName} إجابتها هنا وبانتظار توقّعك.`;
            resolved = true;
            break;
          }
        }
        if (resolved) break;
      }
      if (resolved) break;
    }
  }

  // 3. Wife: find next unanswered question
  if (!resolved && !isHusband) {
    for (const r of realms) {
      for (const s of r.sets) {
        const setAnswers = answersMap[s.id] ?? {};
        for (let i = 0; i < s.questions.length; i += 1) {
          const q = s.questions[i];
          if ((setAnswers[q.id]?.length ?? 0) === 0) {
            pickedRealm = r;
            pickedSet = s;
            pickedQuestion = q;
            pickedIndex = i;
            questionSource = 'next-unanswered';
            questionReason = `سؤالكِ التالي في محور «${r.title}» لإكمال خريطتكما.`;
            resolved = true;
            break;
          }
        }
        if (resolved) break;
      }
      if (resolved) break;
    }
  }

  // 4. Fallback: first answered question for review, or very first question
  if (!resolved) {
    for (const r of realms) {
      for (const s of r.sets) {
        const setAnswers = answersMap[s.id] ?? {};
        for (let i = 0; i < s.questions.length; i += 1) {
          if ((setAnswers[s.questions[i].id]?.length ?? 0) > 0) {
            pickedRealm = r;
            pickedSet = s;
            pickedQuestion = s.questions[i];
            pickedIndex = i;
            questionSource = 'review';
            questionReason = `وقفة تأمّل في إجابة محفوظة من عالم «${r.title}».`;
            resolved = true;
            break;
          }
        }
        if (resolved) break;
      }
      if (resolved) break;
    }
  }

  const affinity = REALM_THREAD_AFFINITIES[pickedRealm.id];
  const discussedSet = new Set(progress.modeProgress.dialogue.discussedTopicIds);
  const affinityTopic = affinity
    ? DIALOGUE_TOPICS.find((t) => t.id === affinity.topicId)
    : undefined;
  const topic =
    (affinityTopic && !discussedSet.has(affinityTopic.id) ? affinityTopic : undefined) ??
    DIALOGUE_TOPICS.find((t) => !discussedSet.has(t.id)) ??
    affinityTopic ??
    DIALOGUE_TOPICS[0];

  const drawnSet = new Set(progress.modeProgress.cards.drawnCardIds ?? []);
  const affinityCard = affinity
    ? DARE_CARDS_DECK.find((c) => c.id === affinity.cardId)
    : undefined;
  const card =
    (affinityCard && !drawnSet.has(affinityCard.id) ? affinityCard : undefined) ??
    DARE_CARDS_DECK.find((c) => !drawnSet.has(c.id)) ??
    affinityCard ??
    DARE_CARDS_DECK[0];

  const completedChalSet = new Set(progress.modeProgress.challenges.completedChallengeIds);
  const affinityChallenge = affinity
    ? EVENING_CHALLENGES.find((c) => c.id === affinity.challengeId)
    : undefined;
  const challenge =
    (affinityChallenge && !completedChalSet.has(affinityChallenge.id)
      ? affinityChallenge
      : undefined) ??
    EVENING_CHALLENGES.find((c) => !completedChalSet.has(c.id)) ??
    affinityChallenge ??
    EVENING_CHALLENGES[0];

  const daySeed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const actionKind: 'card' | 'challenge' = daySeed % 2 === 0 ? 'card' : 'challenge';

  return {
    realm: pickedRealm,
    set: pickedSet,
    question: pickedQuestion,
    questionIndex: pickedIndex,
    questionSource,
    questionReason,
    topic,
    actionKind,
    card,
    challenge,
  };
}

