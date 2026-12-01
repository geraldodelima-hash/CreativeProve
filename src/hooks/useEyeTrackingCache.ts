import { useState, useEffect, useCallback } from 'react';

// Legacy atom format (v7)
export interface EyeTrackingAtom {
  id: string;
  category: string;
  specificName: string;
  description: string;
  x: number;
  y: number;
  intensity: number;
  confidence: number;
  fixationDuration?: number;
  visualWeight?: number;
  tags: string[];
  text?: string;
}

// v8 Scanpath point
export interface ScanpathPoint {
  id: number;
  x: number;
  y: number;
  label: string;
  type: 'human_face' | 'typography_h1' | 'product_shot' | 'branding' | 
        'cta_button' | 'background' | 'icon' | 'price' | 'offer' | 'other';
}

// v8 Score metric with justification
export interface EyeScoreMetric {
  score: number;
  reason: string;
}

// v8 Eye Scoring Module
export interface EyeScoringModule {
  gravidade_visual: EyeScoreMetric;
  fluxo_informacao: EyeScoreMetric;
  carga_cognitiva: EyeScoreMetric;
  coerencia_caminho: EyeScoreMetric;
  lembranca_marca: EyeScoreMetric;
}

export interface AdvancedMetrics {
  visualGravity: number;
  informationFlowIndex: number;
  cognitiveLoadRatio: number;
  eyePathCoherence: number;
  attentionWasteIndex: number;
  brandRecallStrength: number;
  platformComplianceScore: number;
  promiseFulfillmentIndex: number;
  contextIntegrityScore: number;
}

export interface VisualHierarchy {
  primary: string[];
  secondary: string[];
  tertiary: string[];
}

export interface AttentionFlow {
  entryPoint: string;
  exitPoint: string;
  criticalPath: string[];
  backtrackPoints: string[];
}

export interface EmotionalTone {
  dominant: string;
  intensity: number;
  coherence: number;
}

export interface BrandElements {
  logoVisibility: number;
  colorConsistency: number;
  styleAlignment: number;
}

// Combined analysis format (v8 with legacy compatibility)
export interface EyeTrackingAnalysis {
  // v8 new fields
  scanpath_simulation?: ScanpathPoint[];
  eye_scoring_module?: EyeScoringModule;
  global_score?: number;
  
  // Legacy fields (v7 compatibility)
  atoms: EyeTrackingAtom[];
  readingTime: number;
  readingSequence: string[];
  coherence: number;
  recommendations: string[];
  advancedMetrics?: AdvancedMetrics;
  visualHierarchy?: VisualHierarchy;
  attentionFlow?: AttentionFlow;
  emotionalTone?: EmotionalTone;
  brandElements?: BrandElements;
  timestamp: number;
}

interface CacheEntry {
  analysis: EyeTrackingAnalysis;
  imageUrl: string;
}

const CACHE_KEY = 'eye-tracking-cache';
const MAX_CACHE_SIZE = 50;

export const useEyeTrackingCache = () => {
  const [cache, setCache] = useState<Map<string, CacheEntry>>(new Map());

  // Load cache from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(CACHE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setCache(new Map(Object.entries(parsed)));
      }
    } catch (error) {
      console.error('Failed to load eye tracking cache:', error);
    }
  }, []);

  // Save cache to localStorage
  const saveCache = useCallback((newCache: Map<string, CacheEntry>) => {
    try {
      const cacheObj = Object.fromEntries(newCache);
      localStorage.setItem(CACHE_KEY, JSON.stringify(cacheObj));
    } catch (error) {
      console.error('Failed to save eye tracking cache:', error);
    }
  }, []);

  // Get analysis from cache
  const getAnalysis = useCallback((key: string): EyeTrackingAnalysis | null => {
    return cache.get(key)?.analysis || null;
  }, [cache]);

  // Set analysis in cache
  const setAnalysis = useCallback((key: string, imageUrl: string, analysis: EyeTrackingAnalysis) => {
    setCache(prevCache => {
      const newCache = new Map(prevCache);
      
      // If cache is full, remove oldest entry
      if (newCache.size >= MAX_CACHE_SIZE) {
        const oldestKey = newCache.keys().next().value;
        newCache.delete(oldestKey);
      }
      
      newCache.set(key, { analysis, imageUrl });
      saveCache(newCache);
      return newCache;
    });
  }, [saveCache]);

  // Clear cache
  const clearCache = useCallback(() => {
    setCache(new Map());
    localStorage.removeItem(CACHE_KEY);
  }, []);

  // Get cache stats
  const getCacheStats = useCallback(() => {
    return {
      size: cache.size,
      maxSize: MAX_CACHE_SIZE,
      keys: Array.from(cache.keys())
    };
  }, [cache]);

  // Check if analysis is v8 format
  const isV8Analysis = useCallback((analysis: EyeTrackingAnalysis): boolean => {
    return !!(analysis.scanpath_simulation && analysis.eye_scoring_module);
  }, []);

  return {
    getAnalysis,
    setAnalysis,
    clearCache,
    getCacheStats,
    hasCache: cache.size > 0,
    isV8Analysis
  };
};
