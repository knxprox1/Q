import type { GameRealm, QuestionSet, RealmMotif, RealmStageRole } from '../types';

export interface AxisPulseBlueprint {
  suffix: 's1' | 's2' | 's3' | 's4' | 's5';
  indexLabel: string;
  roleTitle: string;
  buildTitle: (realmTitle: string) => string;
  buildSubtitle: (realmTitle: string) => string;
}

export const PULSE_BLUEPRINTS: readonly AxisPulseBlueprint[] = [
  {
    suffix: 's1',
    indexLabel: '٠١',
    roleTitle: 'إذابة الكوابح',
    buildTitle: () => 'إذابة الكوابح وكسر الصمت',
    buildSubtitle: (title) => `مدخل لطيف وآمن يذيب التردد الأول داخل «${title}»`,
  },
  {
    suffix: 's2',
    indexLabel: '٠٢',
    roleTitle: 'الغمر الحسي',
    buildTitle: () => 'الغمر الحسي والنبض الداخلي',
    buildSubtitle: (title) => `تدرّج دافئ يوقظ استجابة الجسد والحواس ضمن «${title}»`,
  },
  {
    suffix: 's3',
    indexLabel: '٠٣',
    roleTitle: 'تصعيد الكلام',
    buildTitle: () => 'كسر الوقار وتصعيد الكلام',
    buildSubtitle: (title) => `خطوة أجرأ وأكثر صراحة في مفردات ومشاهد «${title}»`,
  },
  {
    suffix: 's4',
    indexLabel: '٠٤',
    roleTitle: 'الخيط المتشابك',
    buildTitle: () => 'الخيط المتشابك وتعميق الشغف',
    buildSubtitle: (title) => `بناء تراكمي يربط اعترافاتكِ السابقة بعمق «${title}»`,
  },
  {
    suffix: 's5',
    indexLabel: '٠٥',
    roleTitle: 'الذروة وعهد الليلة',
    buildTitle: () => 'الذروة وعهد الليلة',
    buildSubtitle: (title) => `أقصى مساحة مصارحة وفعل تطبيقي قريب في «${title}»`,
  },
];

export interface AxisDefinitionInput {
  id: string;
  order: number;
  romanNumeral: string;
  semanticSlug: string;
  title: string;
  tagline: string;
  description: string;
  primingWhisper: string;
  readinessTier: 1 | 2 | 3 | 4 | 5 | 6;
  stageRole: RealmStageRole;
  accentHex: string;
  secondaryHex: string;
  artworkSrc: string;
  motif: RealmMotif;
  pulseOverrides?: Partial<Record<AxisPulseBlueprint['suffix'], { title: string; subtitle: string }>>;
}

export function buildEmptyAxisSets(input: AxisDefinitionInput): QuestionSet[] {
  return PULSE_BLUEPRINTS.map((bp) => {
    const override = input.pulseOverrides?.[bp.suffix];
    return {
      id: `${input.id}${bp.suffix}`,
      realmId: input.id,
      indexLabel: bp.indexLabel,
      title: override?.title ?? bp.buildTitle(input.title),
      subtitle: override?.subtitle ?? bp.buildSubtitle(input.title),
      questions: [],
    };
  });
}

export function createEmptyAxisRealm(input: AxisDefinitionInput): GameRealm {
  return {
    id: input.id,
    journeyId: 'season-1-backdoor',
    semanticSlug: input.semanticSlug,
    order: input.order,
    romanNumeral: input.romanNumeral,
    title: input.title,
    tagline: input.tagline,
    description: input.description,
    primingWhisper: input.primingWhisper,
    readinessTier: input.readinessTier,
    stageRole: input.stageRole,
    accentHex: input.accentHex,
    secondaryHex: input.secondaryHex,
    artworkSrc: input.artworkSrc,
    motif: input.motif,
    sets: buildEmptyAxisSets(input),
  };
}
