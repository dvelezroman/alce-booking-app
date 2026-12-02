export type EarlyWarningCriticalityLevel = 1 | 2 | 3 | 4 | 5;

export interface EarlyWarningCriticalityInput {
  lowScheduling: boolean;
  longTimeInStage: boolean;
  meetingsInWindow: number;
  minHoursScheduled: number;
  daysInStage: number;
  maxDaysInCurrentStage: number;
  followUpPending?: boolean;
}

/** Alineado con prioridad del API (poca prog. > etapa larga) y gravedad sobre umbral. */
const CRITICALITY_WEIGHTS = {
  alertBoth: 40,
  alertLowOnly: 28,
  alertLongOnly: 14,
  stageBaseAtThreshold: 8,
  stageOverThresholdFactor: 48,
  stageMax: 32,
  schedulingBase: 6,
  schedulingDeficitFactor: 30,
  schedulingMax: 26,
  followUpPending: 8,
} as const;

const LEVEL_THRESHOLDS: Record<EarlyWarningCriticalityLevel, number> = {
  5: 70,
  4: 50,
  3: 34,
  2: 18,
  1: 0,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 1 = verde (riesgo bajo) … 5 = rojo (riesgo muy alto).
 */
export function computeEarlyWarningCriticality(
  row: EarlyWarningCriticalityInput,
): EarlyWarningCriticalityLevel {
  let score = 0;

  if (row.lowScheduling && row.longTimeInStage) {
    score += CRITICALITY_WEIGHTS.alertBoth;
  } else if (row.lowScheduling) {
    score += CRITICALITY_WEIGHTS.alertLowOnly;
  } else if (row.longTimeInStage) {
    score += CRITICALITY_WEIGHTS.alertLongOnly;
  }

  if (row.longTimeInStage && row.maxDaysInCurrentStage > 0) {
    const ratio = row.daysInStage / row.maxDaysInCurrentStage;
    const overThreshold = Math.max(0, ratio - 1);
    score += clamp(
      CRITICALITY_WEIGHTS.stageBaseAtThreshold +
        overThreshold * CRITICALITY_WEIGHTS.stageOverThresholdFactor,
      0,
      CRITICALITY_WEIGHTS.stageMax,
    );
  }

  if (row.lowScheduling && row.minHoursScheduled > 0) {
    const deficit = 1 - row.meetingsInWindow / row.minHoursScheduled;
    score += clamp(
      CRITICALITY_WEIGHTS.schedulingBase +
        deficit * CRITICALITY_WEIGHTS.schedulingDeficitFactor,
      0,
      CRITICALITY_WEIGHTS.schedulingMax,
    );
  }

  if (row.followUpPending) {
    score += CRITICALITY_WEIGHTS.followUpPending;
  }

  if (score >= LEVEL_THRESHOLDS[5]) return 5;
  if (score >= LEVEL_THRESHOLDS[4]) return 4;
  if (score >= LEVEL_THRESHOLDS[3]) return 3;
  if (score >= LEVEL_THRESHOLDS[2]) return 2;
  return 1;
}

const CRITICALITY_LABELS: Record<EarlyWarningCriticalityLevel, string> = {
  1: 'Riesgo bajo',
  2: 'Riesgo leve',
  3: 'Riesgo moderado',
  4: 'Riesgo alto',
  5: 'Riesgo muy alto',
};

export function earlyWarningCriticalityLabel(
  level: EarlyWarningCriticalityLevel,
): string {
  return CRITICALITY_LABELS[level];
}

export function earlyWarningCriticalityRowClass(
  level: EarlyWarningCriticalityLevel,
  block: 'early-warnings' | 'admin-dashboard-early-warnings',
): string {
  return `${block}__row--criticality-${level}`;
}

export const EARLY_WARNING_CRITICALITY_LEGEND: ReadonlyArray<{
  level: EarlyWarningCriticalityLevel;
  label: string;
  description: string;
}> = [
  {
    level: 1,
    label: CRITICALITY_LABELS[1],
    description: 'Una alerta leve, cerca del umbral',
  },
  {
    level: 2,
    label: CRITICALITY_LABELS[2],
    description: 'Una alerta o poco margen en etapa/programación',
  },
  {
    level: 3,
    label: CRITICALITY_LABELS[3],
    description: 'Alerta marcada o dos señales moderadas',
  },
  {
    level: 4,
    label: CRITICALITY_LABELS[4],
    description: 'Ambas alertas o mucho desvío del umbral',
  },
  {
    level: 5,
    label: CRITICALITY_LABELS[5],
    description: 'Ambas alertas graves o seguimiento pendiente urgente',
  },
];