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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 1 = verde (riesgo bajo) … 5 = rojo (riesgo muy alto), según tipo de alerta
 * y cuánto superan los umbrales de etapa y programación.
 */
export function computeEarlyWarningCriticality(
  row: EarlyWarningCriticalityInput,
): EarlyWarningCriticalityLevel {
  let score = 0;

  if (row.lowScheduling && row.longTimeInStage) {
    score += 36;
  } else if (row.lowScheduling) {
    score += 24;
  } else if (row.longTimeInStage) {
    score += 14;
  }

  if (row.longTimeInStage && row.maxDaysInCurrentStage > 0) {
    const ratio = row.daysInStage / row.maxDaysInCurrentStage;
    score += clamp((ratio - 0.75) * 28, 0, 32);
  }

  if (row.lowScheduling && row.minHoursScheduled > 0) {
    const coverage = row.meetingsInWindow / row.minHoursScheduled;
    score += clamp((1 - coverage) * 32, 6, 28);
  }

  if (row.followUpPending) {
    score += 6;
  }

  if (score >= 78) return 5;
  if (score >= 58) return 4;
  if (score >= 40) return 3;
  if (score >= 22) return 2;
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