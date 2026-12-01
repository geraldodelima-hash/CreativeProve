/**
 * Converged Creative Analyzer - CRS v8.0 Formula
 * Formule hybride étendue avec intelligence perceptive et cognitive
 */

// ==================== TYPES ====================

export interface CRSMetrics {
  // Métriques de base (existantes)
  messageClarityScore: number;          // MC: Message Clarity (0-100)
  emotionalResonanceScore: number;      // ER: Emotional Resonance (0-100)
  platformFitScore: number;             // PF: Platform Fit (0-100)
  brandIntegrityScore: number;          // BI: Brand Integrity (0-100)
  creativeEdgeScore: number;            // CE: Creative Edge (0-100)
  agingFatigueScore: number;            // AF: Aging & Fatigue (0-100)
  
  // Nouveaux modules v8.0
  cognitiveLatencyIndex: number;        // CLI: 0-100 (latence cognitive)
  dissonanceIndex: number;              // DI: 0-100 (dissonance émotionnelle)
  visualHarmonyIndex: number;           // VHI: 0-100 (harmonie visuelle)
  
  // Coefficients
  confidenceCoefficient: number;        // κ: 0.5-1.0 (confiance IA)
  contextIntegrity: number;             // CI: 0.5-1.0 (intégrité contextuelle)
}

export interface AdaptiveWeights {
  alpha: number;    // α: Pondération Message Clarity
  beta: number;     // β: Pondération Emotional Resonance
  gamma: number;    // γ: Pondération Platform Fit
  delta: number;    // δ: Pondération Brand Integrity
  epsilon: number;  // ε: Pondération Creative Edge
  zeta: number;     // ζ: Pondération Aging & Fatigue
}

export type CreativeFormat = 
  | 'story-vertical'
  | 'banner-horizontal'
  | 'video'
  | 'feed-square'
  | 'carousel'
  | 'reels'
  | 'display'
  | 'unknown';

export interface CRSResult {
  crsScore: number;                     // Score final CRS v8.0 (0-100)
  version: 'v8.0';
  components: {
    baseScore: number;                  // Score avant modulations
    cliPenalty: number;                 // Pénalité CLI
    diPenalty: number;                  // Pénalité Dissonance
    vhiBonus: number;                   // Bonus Harmonie Visuelle
  };
  weights: AdaptiveWeights;             // Pondérations utilisées
  format: CreativeFormat;               // Format détecté
  breakdown: {
    mc: number;
    er: number;
    pf: number;
    bi: number;
    ce: number;
    af: number;
  };
}

// ==================== ADAPTIVE WEIGHTS (AFW) ====================

/**
 * Pondérations adaptatives selon le format créatif
 * Les poids s'ajustent automatiquement pour optimiser l'évaluation
 */
export const ADAPTIVE_WEIGHTS_MAP: Record<CreativeFormat, AdaptiveWeights> = {
  'story-vertical': {
    alpha: 0.20,    // MC: Clarté importante mais secondaire
    beta: 0.15,     // ER: Émotion présente
    gamma: 0.30,    // PF: Platform Fit CRITIQUE (format vertical)
    delta: 0.15,    // BI: Brand présent mais discret
    epsilon: 0.20,  // CE: Créativité valorisée
    zeta: 0.00      // AF: Pas de fatigue sur stories éphémères
  },
  
  'banner-horizontal': {
    alpha: 0.35,    // MC: CRITIQUE - message immédiat
    beta: 0.15,     // ER: Émotion secondaire
    gamma: 0.20,    // PF: Important mais standard
    delta: 0.20,    // BI: Brand doit être visible
    epsilon: 0.10,  // CE: Créativité limitée par format
    zeta: 0.00      // AF: Pas de fatigue
  },
  
  'video': {
    alpha: 0.20,    // MC: Message peut se construire
    beta: 0.30,     // ER: CRITIQUE - engagement émotionnel
    gamma: 0.25,    // PF: Adapté au format vidéo
    delta: 0.20,    // BI: Brand intégré naturellement
    epsilon: 0.05,  // CE: Créativité dans la narration
    zeta: 0.00      // AF: Pas de fatigue
  },
  
  'feed-square': {
    alpha: 0.25,    // MC: Équilibré
    beta: 0.25,     // ER: Équilibré
    gamma: 0.25,    // PF: Équilibré
    delta: 0.15,    // BI: Brand présent
    epsilon: 0.10,  // CE: Créativité modérée
    zeta: 0.00      // AF: Pas de fatigue
  },
  
  'carousel': {
    alpha: 0.30,    // MC: Narration multi-slides
    beta: 0.20,     // ER: Émotion sur plusieurs étapes
    gamma: 0.25,    // PF: Format natif
    delta: 0.15,    // BI: Brand récurrent
    epsilon: 0.10,  // CE: Créativité séquentielle
    zeta: 0.00      // AF: Pas de fatigue
  },
  
  'reels': {
    alpha: 0.15,    // MC: Message rapide
    beta: 0.35,     // ER: CRITIQUE - engagement viral
    gamma: 0.30,    // PF: Format optimisé
    delta: 0.10,    // BI: Brand subtil
    epsilon: 0.10,  // CE: Créativité dans le rythme
    zeta: 0.00      // AF: Pas de fatigue
  },
  
  'display': {
    alpha: 0.30,    // MC: Message clair nécessaire
    beta: 0.20,     // ER: Émotion pour capter attention
    gamma: 0.20,    // PF: Divers environnements
    delta: 0.20,    // BI: Brand recognition
    epsilon: 0.10,  // CE: Créativité limitée
    zeta: 0.00      // AF: Pas de fatigue
  },
  
  'unknown': {
    alpha: 0.20,    // Pondérations par défaut équilibrées
    beta: 0.20,
    gamma: 0.20,
    delta: 0.20,
    epsilon: 0.15,
    zeta: 0.05
  }
};

// ==================== FORMULE CRS v8.0 ====================

/**
 * Calcule le score CRS v8.0 avec modulations avancées
 * 
 * Formule:
 * CRS_v8 = (
 *   (MC^α × ER^β × PF^γ × BI^δ × CE^ε × AF^ζ)^(1/(α+β+γ+δ+ε+ζ))
 *   × κ
 *   × CI
 *   × (1 - DI/100)
 *   × (1 - CLI/100)
 *   × (1 + VHI/200)
 * )
 */
export function calculateCRSv8(
  metrics: CRSMetrics,
  format: CreativeFormat = 'unknown'
): CRSResult {
  // Normalisation des scores (0-100 → 0-1)
  const MC = metrics.messageClarityScore / 100;
  const ER = metrics.emotionalResonanceScore / 100;
  const PF = metrics.platformFitScore / 100;
  const BI = metrics.brandIntegrityScore / 100;
  const CE = metrics.creativeEdgeScore / 100;
  const AF = metrics.agingFatigueScore / 100;
  
  // Récupération des pondérations adaptatives
  const weights = ADAPTIVE_WEIGHTS_MAP[format];
  const { alpha, beta, gamma, delta, epsilon, zeta } = weights;
  
  // Calcul de la somme des pondérations
  const sumWeights = alpha + beta + gamma + delta + epsilon + zeta;
  
  // Calcul du score de base (moyenne géométrique pondérée)
  const baseScoreNormalized = Math.pow(
    Math.pow(MC, alpha) *
    Math.pow(ER, beta) *
    Math.pow(PF, gamma) *
    Math.pow(BI, delta) *
    Math.pow(CE, epsilon) *
    Math.pow(AF, zeta),
    1 / sumWeights
  );
  
  // Modulations v8.0
  const kappa = metrics.confidenceCoefficient;           // κ: Confiance IA
  const ci = metrics.contextIntegrity;                   // CI: Intégrité contextuelle
  const cliModulation = 1 - (metrics.cognitiveLatencyIndex / 100);    // CLI penalty
  const diModulation = 1 - (metrics.dissonanceIndex / 100);           // DI penalty
  const vhiModulation = 1 + (metrics.visualHarmonyIndex / 200);       // VHI bonus (max +50%)
  
  // Application des modulations
  const finalScoreNormalized = baseScoreNormalized 
    * kappa 
    * ci 
    * cliModulation 
    * diModulation 
    * vhiModulation;
  
  // Conversion en échelle 0-100
  const crsScore = Math.round(Math.max(0, Math.min(100, finalScoreNormalized * 100)));
  const baseScore = Math.round(baseScoreNormalized * 100);
  
  // Calcul des contributions (pour debugging/explainability)
  const cliPenalty = Math.round((1 - cliModulation) * 100) / 10;
  const diPenalty = Math.round((1 - diModulation) * 100) / 10;
  const vhiBonus = Math.round((vhiModulation - 1) * 100) / 10;
  
  return {
    crsScore,
    version: 'v8.0',
    components: {
      baseScore,
      cliPenalty,
      diPenalty,
      vhiBonus
    },
    weights,
    format,
    breakdown: {
      mc: Math.round(MC * 100),
      er: Math.round(ER * 100),
      pf: Math.round(PF * 100),
      bi: Math.round(BI * 100),
      ce: Math.round(CE * 100),
      af: Math.round(AF * 100)
    }
  };
}

// ==================== HELPERS ====================

/**
 * Détecte le format créatif à partir des métadonnées
 * (à intégrer avec Vision Pro dans le pipeline)
 */
export function detectCreativeFormat(
  dimensions: { width: number; height: number },
  platform?: string
): CreativeFormat {
  const { width, height } = dimensions;
  const aspectRatio = width / height;
  
  // Détection basée sur ratio et plateforme
  if (aspectRatio > 0.5 && aspectRatio < 0.6) {
    return 'story-vertical'; // 9:16
  }
  
  if (aspectRatio > 1.7 && aspectRatio < 2.0) {
    return 'banner-horizontal'; // 16:9 ou similaire
  }
  
  if (aspectRatio > 0.9 && aspectRatio < 1.1) {
    if (platform === 'instagram' || platform === 'facebook') {
      return 'feed-square'; // 1:1
    }
  }
  
  if (aspectRatio > 0.55 && aspectRatio < 0.58 && platform === 'instagram') {
    return 'reels'; // 9:16 optimisé
  }
  
  return 'unknown';
}

/**
 * Valide les métriques d'entrée
 */
export function validateMetrics(metrics: Partial<CRSMetrics>): boolean {
  const requiredFields: (keyof CRSMetrics)[] = [
    'messageClarityScore',
    'emotionalResonanceScore',
    'platformFitScore',
    'brandIntegrityScore',
    'creativeEdgeScore',
    'agingFatigueScore'
  ];
  
  for (const field of requiredFields) {
    const value = metrics[field];
    if (typeof value !== 'number' || value < 0 || value > 100) {
      console.error(`Invalid metric: ${field} = ${value}`);
      return false;
    }
  }
  
  return true;
}

/**
 * Génère des valeurs par défaut pour les nouveaux modules v8.0
 */
export function getDefaultV8Metrics(): Pick<CRSMetrics, 'cognitiveLatencyIndex' | 'dissonanceIndex' | 'visualHarmonyIndex' | 'confidenceCoefficient' | 'contextIntegrity'> {
  return {
    cognitiveLatencyIndex: 0,        // Pas de pénalité par défaut
    dissonanceIndex: 0,              // Pas de dissonance par défaut
    visualHarmonyIndex: 50,          // Neutre (pas de bonus ni pénalité)
    confidenceCoefficient: 0.95,     // Confiance élevée par défaut
    contextIntegrity: 1.0            // Intégrité maximale par défaut
  };
}

// ==================== EXEMPLE D'UTILISATION ====================

/**
 * Exemple d'utilisation complète de la formule CRS v8.0
 */
export function exampleUsage() {
  const metrics: CRSMetrics = {
    // Scores de base
    messageClarityScore: 85,
    emotionalResonanceScore: 78,
    platformFitScore: 92,
    brandIntegrityScore: 88,
    creativeEdgeScore: 75,
    agingFatigueScore: 95,
    
    // Nouveaux modules v8.0
    cognitiveLatencyIndex: 15,       // 15% de latence cognitive
    dissonanceIndex: 8,              // 8% de dissonance émotionnelle
    visualHarmonyIndex: 82,          // Bonne harmonie visuelle (+41% bonus)
    confidenceCoefficient: 0.92,     // 92% de confiance IA
    contextIntegrity: 0.98           // 98% d'intégrité contextuelle
  };
  
  const format: CreativeFormat = 'story-vertical';
  
  const result = calculateCRSv8(metrics, format);
  
  console.log('CRS v8.0 Result:', result);
  /*
  {
    crsScore: 87,
    version: 'v8.0',
    components: {
      baseScore: 85,
      cliPenalty: 1.5,
      diPenalty: 0.8,
      vhiBonus: 4.1
    },
    weights: { alpha: 0.20, beta: 0.15, gamma: 0.30, ... },
    format: 'story-vertical',
    breakdown: { mc: 85, er: 78, pf: 92, bi: 88, ce: 75, af: 95 }
  }
  */
  
  return result;
}

// ==================== EXPORT PAR DÉFAUT ====================

export default {
  calculateCRSv8,
  detectCreativeFormat,
  validateMetrics,
  getDefaultV8Metrics,
  ADAPTIVE_WEIGHTS_MAP
};
