/**
 * Adaptive Scoring System v9.0
 * Campaign-specific scoring weights for Converged Creative Analyzer
 */

export type CampaignObjective = 'awareness' | 'conversion' | 'brandformance';

export interface AdaptiveScoringWeights {
  attention: number;       // VSI - Visual Saliency Index
  clarity: number;         // MC + Readability Ratio
  emotion: number;         // ER + EAI - Emotional Resonance + Alignment
  coherence: number;       // BI - Brand Integrity
  impact: number;          // CE + AF + VCI - Creative Edge + Aging Fatigue + Visual Competition
}

export const CAMPAIGN_WEIGHTS: Record<CampaignObjective, AdaptiveScoringWeights> = {
  awareness: {
    attention: 0.25,
    clarity: 0.15,
    emotion: 0.30,
    coherence: 0.20,
    impact: 0.10,
  },
  conversion: {
    attention: 0.20,
    clarity: 0.30,
    emotion: 0.15,
    coherence: 0.20,
    impact: 0.15,
  },
  brandformance: {
    attention: 0.22,
    clarity: 0.22,
    emotion: 0.23,
    coherence: 0.20,
    impact: 0.13,
  },
};

export interface SubScores {
  readability_ratio: number;           // 0-1: Text legibility
  visual_competition_index: number;    // 0-1: Visual clutter
  emotional_alignment_index: number;   // 0-1: Emotion consistency
}

export interface AdaptiveScoringResult {
  objective: CampaignObjective;
  objective_confidence: number;        // 0-100: Confidence in objective detection
  crs: number;                         // 0-100: Converged Resonance Score
  confidence_index: number;            // 0-1: Overall analysis reliability
  scores: {
    attention: number;                 // 0-100
    clarity: number;                   // 0-100
    emotion: number;                   // 0-100
    coherence: number;                 // 0-100
    impact: number;                    // 0-100
  };
  sub_scores: SubScores;
  dominant_emotion: string;
  insights: string[];
  creative_verdict: string;
  recommendations: Array<{
    action: string;
    impact: 'élevé' | 'moyen' | 'faible';
  }>;
  strategic_insight: string;
  cultural_context?: string;
}

/**
 * Calculate weighted CRS score based on campaign objective
 * @param objective - Campaign objective (can be manually set or AI-detected)
 * @param scores - Individual dimension scores
 * @param confidenceIndex - Confidence in the analysis (0-1)
 * @param manualObjective - If true, indicates this objective was manually set by user
 */
export function calculateAdaptiveScore(
  objective: CampaignObjective,
  scores: {
    attention: number;
    clarity: number;
    emotion: number;
    coherence: number;
    impact: number;
  },
  confidenceIndex: number,
  manualObjective: boolean = false
): number {
  const weights = CAMPAIGN_WEIGHTS[objective];
  
  const weightedScore = 
    scores.attention * weights.attention +
    scores.clarity * weights.clarity +
    scores.emotion * weights.emotion +
    scores.coherence * weights.coherence +
    scores.impact * weights.impact;
  
  // Apply confidence modifier
  // If objective was manually set, boost confidence slightly
  const adjustedConfidence = manualObjective 
    ? Math.min(1.0, confidenceIndex * 1.05) 
    : confidenceIndex;
  
  const finalScore = weightedScore * adjustedConfidence;
  
  return Math.round(Math.min(100, Math.max(0, finalScore)));
}

/**
 * Get scoring weights description for a campaign objective
 */
export function getWeightsDescription(objective: CampaignObjective): string {
  const weights = CAMPAIGN_WEIGHTS[objective];
  return `
PONDÉRATIONS ${objective.toUpperCase()}:
- Atenção Visual (VSI): ${(weights.attention * 100).toFixed(0)}%
- Clareza Mensagem (MC + RR): ${(weights.clarity * 100).toFixed(0)}%
- Ressonância Emocional (ER + EAI): ${(weights.emotion * 100).toFixed(0)}%
- Coerência Marca (BI): ${(weights.coherence * 100).toFixed(0)}%
- Impacto Global (CE + AF + VCI): ${(weights.impact * 100).toFixed(0)}%
  `.trim();
}

/**
 * Determine campaign objective from creative elements
 * Used by AI when objective is not provided
 */
export interface ObjectiveDetectionInput {
  hasCTA: boolean;
  ctaStrength: number;      // 0-1
  emotionalIntensity: number; // 0-1
  messageComplexity: number;  // 0-1
  brandVisibility: number;    // 0-1
}

export function detectCampaignObjective(input: ObjectiveDetectionInput): {
  objective: CampaignObjective;
  confidence: number;
} {
  let scores = {
    awareness: 0,
    conversion: 0,
    brandformance: 0,
  };

  // CTA presence and strength
  if (input.hasCTA) {
    scores.conversion += input.ctaStrength * 40;
    scores.brandformance += input.ctaStrength * 20;
  } else {
    scores.awareness += 30;
  }

  // Emotional intensity
  if (input.emotionalIntensity > 0.7) {
    scores.awareness += 30;
    scores.brandformance += 15;
  } else if (input.emotionalIntensity < 0.3) {
    scores.conversion += 20;
  }

  // Message complexity
  if (input.messageComplexity < 0.4) {
    scores.conversion += 25;
  } else if (input.messageComplexity > 0.7) {
    scores.awareness += 15;
  }

  // Brand visibility
  if (input.brandVisibility > 0.6) {
    scores.brandformance += 30;
    scores.awareness += 10;
  } else {
    scores.conversion += 15;
  }

  // Find highest score
  const maxScore = Math.max(scores.awareness, scores.conversion, scores.brandformance);
  const objective = Object.entries(scores).find(([_, score]) => score === maxScore)?.[0] as CampaignObjective;
  
  // Calculate confidence (normalize to 0-100)
  const totalScore = scores.awareness + scores.conversion + scores.brandformance;
  const confidence = Math.round((maxScore / totalScore) * 100);

  return {
    objective: objective || 'brandformance',
    confidence,
  };
}
