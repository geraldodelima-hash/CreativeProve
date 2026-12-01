/**
 * CRS+ v13.1 - Converged Rating System Plus
 * 
 * Moteur de scoring unifié combinant :
 * - Eye-tracking metrics (Focus Efficiency, Eye Path Coherence, TWA, AWI, Brand Visibility)
 * - Vertex AI + Gemini analysis
 * - Validation format/plateforme stricte
 * - Pondération adaptative par objectif marketing
 * - Confidence Index
 */

export type CampaignObjective = 'awareness' | 'conversion' | 'brandformance';
export type Platform = 'tiktok' | 'youtube' | 'youtube_shorts' | 'meta' | 'meta_reels' | 
  'linkedin' | 'pinterest' | 'display' | 'x' | 'snapchat' | 'dooh' | 'spotify' | 'twitch';
export type MediaType = 'image' | 'video';

export interface EyeTrackingMetrics {
  focusEfficiency: number; // 0-100
  eyePathCoherence: number; // 0-100
  temporalAttentionWeight: number; // 0-100
  attentionWasteIndex: number; // 0-100 (lower is better, will be inverted)
  brandVisibilityTime: number; // seconds
  readabilityRatio: number; // 0-100
  visualCompetitionIndex: number; // 0-1 (lower is better)
  hookVisibility0_2s?: number; // 0-100 (for videos)
  ctaSalience?: number; // 0-100
  logoDwellTime?: number; // seconds
}

export interface VertexAnalysis {
  emotionalAlignment: number; // 0-100
  narrativeClarity: number; // 0-100
  tonalCoherence: number; // 0-100
  visualAudioSync?: number; // 0-100 (for videos)
  dominantEmotions?: string[];
  textLegibility?: number; // 0-100
}

export interface CRSPlusInput {
  eyeTrackingMetrics: EyeTrackingMetrics;
  vertexAnalysis: VertexAnalysis;
  objective: CampaignObjective;
  platform: Platform;
  mediaType: MediaType;
  duration?: number; // seconds (for videos)
  aspectRatio?: string; // e.g., "9:16", "16:9", "1:1"
}

export interface CRSPlusScores {
  attention: number; // 0-100
  clarity: number; // 0-100
  emotion: number; // 0-100
  coherence: number; // 0-100
  impact: number; // 0-100
  CRS_plus: number; // 0-100
  confidence_index: number; // 0-1
}

export interface Alert {
  type: string;
  active: boolean;
  severity?: 'low' | 'medium' | 'high';
  message?: string;
}

export interface Recommendation {
  action: string;
  expected_gain_pts: number;
  priority?: 'low' | 'medium' | 'high';
}

export interface CRSPlusResult {
  version: string;
  objective: CampaignObjective;
  platform: Platform;
  media_type: MediaType;
  scores: CRSPlusScores;
  alerts: Alert[];
  insights: string[];
  recommendations: Recommendation[];
  breakdown: {
    attention_components: Record<string, number>;
    clarity_components: Record<string, number>;
    emotion_components: Record<string, number>;
    coherence_components: Record<string, number>;
    impact_components: Record<string, number>;
  };
}

// Pondérations adaptatives par objectif
const OBJECTIVE_WEIGHTS: Record<CampaignObjective, Record<string, number>> = {
  awareness: {
    attention: 0.35,
    emotion: 0.25,
    clarity: 0.15,
    coherence: 0.15,
    impact: 0.10
  },
  conversion: {
    impact: 0.35,
    clarity: 0.25,
    attention: 0.20,
    coherence: 0.15,
    emotion: 0.05
  },
  brandformance: {
    attention: 0.20,
    clarity: 0.20,
    emotion: 0.20,
    coherence: 0.20,
    impact: 0.20
  }
};

// Multiplicateurs par plateforme
const PLATFORM_MULTIPLIERS: Record<Platform, number> = {
  tiktok: 1.05, // Bonus pour contenu optimisé TikTok
  youtube_shorts: 1.03,
  meta_reels: 1.03,
  youtube: 1.0,
  meta: 1.0,
  linkedin: 0.98, // Légère pénalité car moins de dynamique
  pinterest: 1.0,
  display: 0.95, // Format plus contraint
  x: 1.0,
  snapchat: 1.02,
  dooh: 0.97,
  spotify: 0.98,
  twitch: 1.02
};

// Validation format par plateforme
export const PLATFORM_REQUIREMENTS: Record<Platform, {
  mediaType: MediaType | MediaType[];
  ratios: string[];
  maxDuration?: number;
  minDuration?: number;
}> = {
  tiktok: { 
    mediaType: 'video', 
    ratios: ['9:16'], 
    maxDuration: 60,
    minDuration: 7
  },
  youtube_shorts: { 
    mediaType: 'video', 
    ratios: ['9:16'], 
    maxDuration: 60,
    minDuration: 7
  },
  meta_reels: { 
    mediaType: 'video', 
    ratios: ['9:16'], 
    maxDuration: 90,
    minDuration: 7
  },
  youtube: { 
    mediaType: 'video', 
    ratios: ['16:9'], 
    minDuration: 15
  },
  meta: { 
    mediaType: ['image', 'video'], 
    ratios: ['1:1', '4:5', '16:9', '9:16']
  },
  linkedin: { 
    mediaType: ['image', 'video'], 
    ratios: ['1:1', '16:9', '4:5']
  },
  pinterest: { 
    mediaType: ['image', 'video'], 
    ratios: ['2:3', '9:16', '1:1']
  },
  display: { 
    mediaType: 'image', 
    ratios: ['16:9', '1:1', '728:90', '300:250']
  },
  x: { 
    mediaType: ['image', 'video'], 
    ratios: ['16:9', '1:1', '4:5']
  },
  snapchat: { 
    mediaType: ['image', 'video'], 
    ratios: ['9:16']
  },
  dooh: { 
    mediaType: ['image', 'video'], 
    ratios: ['16:9', '9:16', '1:1']
  },
  spotify: { 
    mediaType: ['image', 'video'], 
    ratios: ['1:1', '16:9']
  },
  twitch: { 
    mediaType: 'video', 
    ratios: ['16:9']
  }
};

/**
 * Calcule le score Attention à partir des métriques eye-tracking
 */
function calculateAttentionScore(
  eyeMetrics: EyeTrackingMetrics,
  mediaType: MediaType
): { score: number; components: Record<string, number> } {
  const components: Record<string, number> = {
    focusEfficiency: eyeMetrics.focusEfficiency * 0.35,
    temporalAttentionWeight: eyeMetrics.temporalAttentionWeight * 0.30,
    eyePathCoherence: eyeMetrics.eyePathCoherence * 0.20,
    attentionWasteReduction: (100 - eyeMetrics.attentionWasteIndex) * 0.15
  };

  // Bonus pour hook rapide sur vidéos
  if (mediaType === 'video' && eyeMetrics.hookVisibility0_2s) {
    components.hookVisibility = eyeMetrics.hookVisibility0_2s * 0.10;
  }

  const score = Object.values(components).reduce((sum, val) => sum + val, 0);
  return { score: Math.min(100, score), components };
}

/**
 * Calcule le score Clarté à partir des métriques eye-tracking et Vertex
 */
function calculateClarityScore(
  eyeMetrics: EyeTrackingMetrics,
  vertexAnalysis: VertexAnalysis
): { score: number; components: Record<string, number> } {
  const components: Record<string, number> = {
    readabilityRatio: eyeMetrics.readabilityRatio * 0.40,
    eyePathCoherence: eyeMetrics.eyePathCoherence * 0.25,
    visualCompetitionReduction: (1 - eyeMetrics.visualCompetitionIndex) * 100 * 0.20,
    textLegibility: (vertexAnalysis.textLegibility || 80) * 0.15
  };

  const score = Object.values(components).reduce((sum, val) => sum + val, 0);
  return { score: Math.min(100, score), components };
}

/**
 * Calcule le score Émotion à partir de l'analyse Vertex
 */
function calculateEmotionScore(
  vertexAnalysis: VertexAnalysis
): { score: number; components: Record<string, number> } {
  const components: Record<string, number> = {
    emotionalAlignment: vertexAnalysis.emotionalAlignment * 0.60,
    tonalCoherence: vertexAnalysis.tonalCoherence * 0.40
  };

  const score = Object.values(components).reduce((sum, val) => sum + val, 0);
  return { score: Math.min(100, score), components };
}

/**
 * Calcule le score Cohérence à partir des métriques combinées
 */
function calculateCoherenceScore(
  eyeMetrics: EyeTrackingMetrics,
  vertexAnalysis: VertexAnalysis,
  mediaType: MediaType
): { score: number; components: Record<string, number> } {
  const components: Record<string, number> = {
    narrativeClarity: vertexAnalysis.narrativeClarity * 0.35,
    eyePathCoherence: eyeMetrics.eyePathCoherence * 0.30,
    tonalCoherence: vertexAnalysis.tonalCoherence * 0.25
  };

  // Pour les vidéos, ajouter sync audio-visuel
  if (mediaType === 'video' && vertexAnalysis.visualAudioSync) {
    components.visualAudioSync = vertexAnalysis.visualAudioSync * 0.10;
  }

  const score = Object.values(components).reduce((sum, val) => sum + val, 0);
  return { score: Math.min(100, score), components };
}

/**
 * Calcule le score Impact à partir des métriques de marque et CTA
 */
function calculateImpactScore(
  eyeMetrics: EyeTrackingMetrics
): { score: number; components: Record<string, number> } {
  const components: Record<string, number> = {
    brandVisibility: Math.min(100, eyeMetrics.brandVisibilityTime * 25) * 0.40,
    ctaSalience: (eyeMetrics.ctaSalience || 70) * 0.35,
    logoDwell: Math.min(100, (eyeMetrics.logoDwellTime || 0.5) * 50) * 0.25
  };

  const score = Object.values(components).reduce((sum, val) => sum + val, 0);
  return { score: Math.min(100, score), components };
}

/**
 * Calcule le Confidence Index basé sur la qualité des données
 */
function calculateConfidenceIndex(
  eyeMetrics: EyeTrackingMetrics,
  vertexAnalysis: VertexAnalysis,
  mediaType: MediaType
): number {
  let confidence = 1.0;

  // Pénalités pour données manquantes ou faibles
  if (eyeMetrics.focusEfficiency < 30) confidence -= 0.15;
  if (eyeMetrics.readabilityRatio < 40) confidence -= 0.10;
  if (vertexAnalysis.emotionalAlignment < 40) confidence -= 0.10;
  
  // Bonus pour données complètes sur vidéos
  if (mediaType === 'video') {
    if (eyeMetrics.hookVisibility0_2s && eyeMetrics.hookVisibility0_2s > 70) confidence += 0.05;
    if (vertexAnalysis.visualAudioSync && vertexAnalysis.visualAudioSync > 75) confidence += 0.05;
  }

  return Math.max(0.5, Math.min(1.0, confidence));
}

/**
 * Valide le format par rapport aux exigences de la plateforme
 */
function validateFormat(
  platform: Platform,
  mediaType: MediaType,
  aspectRatio?: string,
  duration?: number
): Alert[] {
  const alerts: Alert[] = [];
  const requirements = PLATFORM_REQUIREMENTS[platform];

  // Vérification type de média
  const allowedTypes = Array.isArray(requirements.mediaType) 
    ? requirements.mediaType 
    : [requirements.mediaType];
  
  if (!allowedTypes.includes(mediaType)) {
    alerts.push({
      type: 'format_non_conforme',
      active: true,
      severity: 'high',
      message: `${platform} nécessite ${allowedTypes.join(' ou ')}, pas ${mediaType}`
    });
  }

  // Vérification ratio
  if (aspectRatio && !requirements.ratios.includes(aspectRatio)) {
    alerts.push({
      type: 'ratio_non_optimal',
      active: true,
      severity: 'medium',
      message: `Ratio ${aspectRatio} non optimal pour ${platform}. Recommandé: ${requirements.ratios.join(', ')}`
    });
  }

  // Vérification durée vidéo
  if (mediaType === 'video' && duration) {
    if (requirements.maxDuration && duration > requirements.maxDuration) {
      alerts.push({
        type: 'duration_too_long',
        active: true,
        severity: 'medium',
        message: `Durée ${duration}s dépasse le maximum de ${requirements.maxDuration}s pour ${platform}`
      });
    }
    if (requirements.minDuration && duration < requirements.minDuration) {
      alerts.push({
        type: 'duration_too_short',
        active: true,
        severity: 'low',
        message: `Durée ${duration}s inférieure au minimum recommandé de ${requirements.minDuration}s`
      });
    }
  }

  return alerts;
}

/**
 * Génère des insights contextuels
 */
function generateInsights(
  scores: CRSPlusScores,
  eyeMetrics: EyeTrackingMetrics,
  platform: Platform,
  mediaType: MediaType
): string[] {
  const insights: string[] = [];

  // Insights Attention
  if (scores.attention >= 85) {
    if (mediaType === 'video' && eyeMetrics.hookVisibility0_2s && eyeMetrics.hookVisibility0_2s > 80) {
      insights.push(`Hook visuel capté en moins de 2 secondes, idéal pour ${platform}.`);
    } else {
      insights.push(`Excellente capture d'attention, parfaitement adapté à ${platform}.`);
    }
  } else if (scores.attention < 60) {
    insights.push(`Attention faible : considérer un élément d'accroche plus fort dès les premiers instants.`);
  }

  // Insights Clarté
  if (eyeMetrics.readabilityRatio >= 75 && eyeMetrics.visualCompetitionIndex < 0.4) {
    insights.push(`Excellent équilibre clarté/lisibilité, flux de regard fluide.`);
  } else if (eyeMetrics.readabilityRatio < 60) {
    insights.push(`Lisibilité perfectible : simplifier la hiérarchie visuelle.`);
  }

  // Insights Brand
  if (eyeMetrics.brandVisibilityTime >= 2) {
    insights.push(`Logo visible dès la première seconde, excellente mémorisation marque.`);
  } else if (eyeMetrics.brandVisibilityTime < 1) {
    insights.push(`Visibilité marque limitée : augmenter présence logo et éléments brand.`);
  }

  // Insights CTA
  if (eyeMetrics.ctaSalience && eyeMetrics.ctaSalience >= 80) {
    insights.push(`CTA très saillant, fort potentiel de conversion.`);
  }

  return insights;
}

/**
 * Génère des recommandations avec gain estimé
 */
function generateRecommendations(
  scores: CRSPlusScores,
  eyeMetrics: EyeTrackingMetrics,
  vertexAnalysis: VertexAnalysis,
  platform: Platform,
  mediaType: MediaType
): Recommendation[] {
  const recommendations: Recommendation[] = [];

  // Reco Visual Competition
  if (eyeMetrics.visualCompetitionIndex > 0.6) {
    recommendations.push({
      action: 'Réduire la densité visuelle dans les zones secondaires',
      expected_gain_pts: 3.5,
      priority: 'high'
    });
  } else if (eyeMetrics.visualCompetitionIndex > 0.4) {
    recommendations.push({
      action: 'Simplifier légèrement la composition pour améliorer le focus',
      expected_gain_pts: 1.8,
      priority: 'medium'
    });
  }

  // Reco Readability
  if (eyeMetrics.readabilityRatio < 60) {
    recommendations.push({
      action: 'Augmenter le contraste texte/fond et la taille de police',
      expected_gain_pts: 4.2,
      priority: 'high'
    });
  }

  // Reco CTA
  if (eyeMetrics.ctaSalience && eyeMetrics.ctaSalience < 70) {
    recommendations.push({
      action: 'Augmenter le contraste et la taille du CTA, surtout pour mobile',
      expected_gain_pts: 2.8,
      priority: 'high'
    });
  }

  // Reco Brand
  if (eyeMetrics.brandVisibilityTime < 1.5) {
    recommendations.push({
      action: 'Placer le logo plus tôt et dans la zone de focus primaire',
      expected_gain_pts: 2.0,
      priority: 'medium'
    });
  }

  // Reco Hook vidéo
  if (mediaType === 'video' && eyeMetrics.hookVisibility0_2s && eyeMetrics.hookVisibility0_2s < 70) {
    recommendations.push({
      action: 'Renforcer le hook visuel dans les 2 premières secondes',
      expected_gain_pts: 5.0,
      priority: 'high'
    });
  }

  // Reco Emotion
  if (vertexAnalysis.emotionalAlignment < 65) {
    recommendations.push({
      action: 'Renforcer l\'alignement émotionnel avec la cible',
      expected_gain_pts: 2.5,
      priority: 'medium'
    });
  }

  // Trier par gain décroissant
  return recommendations.sort((a, b) => b.expected_gain_pts - a.expected_gain_pts);
}

/**
 * Fonction principale : calcule le score CRS+ v13.1
 */
export function calculateCRSPlus(input: CRSPlusInput): CRSPlusResult {
  const { eyeTrackingMetrics, vertexAnalysis, objective, platform, mediaType, duration, aspectRatio } = input;

  // 1. Calculer les sous-scores
  const attentionResult = calculateAttentionScore(eyeTrackingMetrics, mediaType);
  const clarityResult = calculateClarityScore(eyeTrackingMetrics, vertexAnalysis);
  const emotionResult = calculateEmotionScore(vertexAnalysis);
  const coherenceResult = calculateCoherenceScore(eyeTrackingMetrics, vertexAnalysis, mediaType);
  const impactResult = calculateImpactScore(eyeTrackingMetrics);

  // 2. Calculer Confidence Index
  const confidenceIndex = calculateConfidenceIndex(eyeTrackingMetrics, vertexAnalysis, mediaType);

  // 3. Appliquer pondérations adaptatives
  const weights = OBJECTIVE_WEIGHTS[objective];
  const weightedScore = 
    attentionResult.score * weights.attention +
    clarityResult.score * weights.clarity +
    emotionResult.score * weights.emotion +
    coherenceResult.score * weights.coherence +
    impactResult.score * weights.impact;

  // 4. Appliquer Confidence Index et multiplicateur plateforme
  const platformMultiplier = PLATFORM_MULTIPLIERS[platform];
  const finalScore = Math.min(100, weightedScore * confidenceIndex * platformMultiplier);

  // 5. Valider format
  const formatAlerts = validateFormat(platform, mediaType, aspectRatio, duration);

  // 6. Alertes supplémentaires
  const additionalAlerts: Alert[] = [];
  if (eyeTrackingMetrics.visualCompetitionIndex > 0.6) {
    additionalAlerts.push({
      type: 'visual_competition_high',
      active: true,
      severity: 'medium',
      message: 'Densité visuelle élevée, risque de confusion'
    });
  }
  if (eyeTrackingMetrics.readabilityRatio < 60) {
    additionalAlerts.push({
      type: 'readability_low',
      active: true,
      severity: 'high',
      message: 'Lisibilité faible, texte difficilement perceptible'
    });
  }
  if (vertexAnalysis.emotionalAlignment < 60) {
    additionalAlerts.push({
      type: 'emotional_dissonance',
      active: true,
      severity: 'medium',
      message: 'Dissonance émotionnelle détectée'
    });
  }

  // 7. Générer insights et recommandations
  const scores: CRSPlusScores = {
    attention: Math.round(attentionResult.score),
    clarity: Math.round(clarityResult.score),
    emotion: Math.round(emotionResult.score),
    coherence: Math.round(coherenceResult.score),
    impact: Math.round(impactResult.score),
    CRS_plus: Math.round(finalScore),
    confidence_index: Math.round(confidenceIndex * 100) / 100
  };

  const insights = generateInsights(scores, eyeTrackingMetrics, platform, mediaType);
  const recommendations = generateRecommendations(scores, eyeTrackingMetrics, vertexAnalysis, platform, mediaType);

  return {
    version: 'scoring-v13.1',
    objective,
    platform,
    media_type: mediaType,
    scores,
    alerts: [...formatAlerts, ...additionalAlerts],
    insights,
    recommendations,
    breakdown: {
      attention_components: attentionResult.components,
      clarity_components: clarityResult.components,
      emotion_components: emotionResult.components,
      coherence_components: coherenceResult.components,
      impact_components: impactResult.components
    }
  };
}

/**
 * Helper pour détecter l'objectif depuis le contexte (fallback)
 */
export function detectObjectiveFromContext(
  ctaPresent: boolean,
  emotionalIntensity: number,
  brandVisibilityTime: number
): CampaignObjective {
  if (ctaPresent && emotionalIntensity < 60) return 'conversion';
  if (brandVisibilityTime > 3 && emotionalIntensity > 70) return 'awareness';
  return 'brandformance';
}
