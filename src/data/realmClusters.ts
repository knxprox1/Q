import type { RealmStageRole } from './types';

export type RealmStageId = RealmStageRole;

export interface RealmStageCluster {
  id: RealmStageId;
  stageNumber: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  subtitle: string;
  orders: readonly number[];
  accentHex: string;
}

export const REALM_CLUSTERS: readonly RealmStageCluster[] = [
  {
    id: 'decondition',
    stageNumber: 1,
    title: 'إذابة الجليد وملاذ الأمان',
    subtitle: 'الموروثات وضجيج اليوم والأمان والشرط الوجداني',
    orders: [1, 2, 3, 4],
    accentHex: '#C42264',
  },
  {
    id: 'desire-mirror',
    stageNumber: 2,
    title: 'نبض الشوق وثقة الجسد',
    subtitle: 'إيقاع المزاج والشوق وثقة الجسد وفتنة الشريك',
    orders: [5, 6, 7, 8],
    accentHex: '#D6286C',
  },
  {
    id: 'sensory-stage',
    stageNumber: 3,
    title: 'مسرح التهيئة وسطوة الحواس',
    subtitle: 'الزينة والمكان والمشهد البصري وسطوة الصوت',
    orders: [9, 10, 11, 12],
    accentHex: '#BA1D58',
  },
  {
    id: 'somatic-play',
    stageNumber: 4,
    title: 'جغرافيا الجسد ولعبة التمهيد',
    subtitle: 'خريطة اللمس وفنون المداعبة والإيقاع والأوضاع',
    orders: [13, 14, 15, 16],
    accentHex: '#B4226A',
  },
  {
    id: 'peak-fantasy',
    stageNumber: 5,
    title: 'الذروة ومسرح الخيال',
    subtitle: 'موجة الذروة والعمق والقطبية ومسرح الخيال',
    orders: [17, 18, 19, 20],
    accentHex: '#9E194D',
  },
  {
    id: 'agency-renewal',
    stageNumber: 6,
    title: 'سلطة الشبق والتجدد الأبدي',
    subtitle: 'المبادرة والعفوية والاحتواء والتجدد المستمر',
    orders: [21, 22, 23, 24],
    accentHex: '#7A123E',
  },
];

export function getRealmStageCluster(order: number): RealmStageCluster {
  return (
    REALM_CLUSTERS.find((cluster) => cluster.orders.includes(order)) ??
    REALM_CLUSTERS[0]
  );
}
