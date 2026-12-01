> Este documento descreve uma versão anterior do pipeline. Modelos, respostas e
> etapas podem ter mudado: confira com `supabase/functions/orchestrate-analysis/index.ts`.

# Pipeline d'Analyse Orchestré - Documentation Technique

## Vue d'ensemble

Le système d'orchestration garantit l'exécution **séquentielle stricte** des analyses avec **idempotence** complète.

## Architecture

### 🎯 Ordre d'exécution (IMMUABLE)

1. **Étape 1 : Eye-Tracking** (OBLIGATOIRE)
   - Images statiques → `analyze-eye-tracking` (Vertex AI Vision + Gemini)
   - Vidéos → `analyze-video` (extraction frames + analyse)
   - **❌ SI ÉCHEC → Pipeline s'arrête immédiatement**

2. **Étape 2 : Analyse Émotionnelle** (APRÈS Étape 1 uniquement)
   - `analyze-creative` avec résultats eye-tracking
   - Correspondance avec cibles
   - **⚠️ Ne démarre QUE si Étape 1 réussie**

3. **Étape 3 : Scoring**
   - Calcul CRS+ v13.1
   - Recommandations

## Garanties du Système

### ✅ Idempotence

- **Vérification automatique** : Si une analyse est en cours pour le même `creative_id`, retourne l'état actuel au lieu de relancer
- **Table `analysis_executions`** : Suivi de chaque exécution avec statuts `pending`, `running`, `completed`, `failed`
- **Option `force_restart`** : Permet de forcer un nouveau démarrage

### 🔒 Contraintes critiques

1. **Séquentialité stricte** : Étape 2 ne peut JAMAIS démarrer avant la complétion de l'Étape 1
2. **Gestion d'erreurs** :
   - Si eye-tracking échoue → Erreur renvoyée avec `allow_retry: true`
   - Si analyse émotionnelle échoue → Eye-tracking conservé, permet reprise
3. **Vertex AI + Gemini** : Tous les appels modèles passent par ces deux services

## API

### Edge Function : `orchestrate-analysis`

**Endpoint** : `/functions/v1/orchestrate-analysis`

**Body** :
```json
{
  "creative_id": "uuid",
  "force_restart": false  // Optional
}
```

**Réponses** :

#### Succès
```json
{
  "success": true,
  "execution_id": "uuid",
  "creative_id": "uuid",
  "steps_completed": ["eye-tracking", "emotional-analysis", "scoring"],
  "message": "Analyse complète réussie"
}
```

#### Déjà en cours
```json
{
  "status": "already_running",
  "execution_id": "uuid",
  "current_step": "eye-tracking",
  "started_at": "2024-01-01T00:00:00Z",
  "message": "Une analyse est déjà en cours..."
}
```

#### Échec Eye-Tracking (Étape 1)
```json
{
  "error": "Eye-tracking analysis failed",
  "details": "Vertex AI Vision error: ...",
  "step": "eye-tracking",
  "execution_id": "uuid",
  "allow_retry": true,
  "message": "L'analyse eye-tracking a échoué. Pipeline arrêté."
}
```

#### Échec Analyse Émotionnelle (Étape 2)
```json
{
  "error": "Emotional analysis failed",
  "details": "Gemini error: ...",
  "step": "emotional-analysis",
  "execution_id": "uuid",
  "eye_tracking_completed": true,
  "allow_retry": true,
  "message": "Eye-tracking OK mais analyse émotionnelle échouée."
}
```

## Base de données

### Table : `analysis_executions`

```sql
CREATE TABLE analysis_executions (
  id UUID PRIMARY KEY,
  creative_id UUID NOT NULL REFERENCES creatives(id),
  execution_type TEXT CHECK (execution_type IN ('eye-tracking', 'emotional-analysis', 'full-pipeline')),
  status TEXT CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  step TEXT CHECK (step IN ('eye-tracking', 'emotional-analysis', 'scoring')),
  started_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  failed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  eye_tracking_result JSONB,
  emotional_analysis_result JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
```

### Index
- `idx_analysis_executions_creative_status` : Vérification rapide des exécutions en cours
- `idx_analysis_executions_started_at` : Nettoyage des anciennes exécutions

### Fonction de nettoyage
```sql
SELECT cleanup_old_analysis_executions();  -- Supprime exécutions > 24h et terminées
```

## Utilisation Frontend

### Composant React : `AnalysisOrchestrator`

```tsx
import { AnalysisOrchestrator } from '@/components/AnalysisOrchestrator';

<AnalysisOrchestrator
  creativeId="uuid"
  onComplete={() => console.log('Analyse terminée')}
  onError={(error) => console.error(error)}
/>
```

**Fonctionnalités** :
- Affichage visuel des 3 étapes du pipeline
- Indicateurs de progression par étape
- Polling automatique pour les exécutions en cours
- Boutons de relance en cas d'échec

## Flux de données

```mermaid
sequenceDiagram
    participant UI as Frontend
    participant Orch as orchestrate-analysis
    participant DB as analysis_executions
    participant ET as analyze-eye-tracking
    participant AC as analyze-creative

    UI->>Orch: POST {creative_id}
    Orch->>DB: Check existing running execution
    alt Execution en cours
        DB-->>Orch: Running execution found
        Orch-->>UI: 409 already_running
    else Nouvelle exécution
        Orch->>DB: INSERT (status=running, step=eye-tracking)
        Orch->>ET: Invoke eye-tracking
        alt Eye-tracking OK
            ET-->>Orch: Success + analysis
            Orch->>DB: UPDATE eye_tracking_result
            Orch->>AC: Invoke emotional analysis
            alt Emotional OK
                AC-->>Orch: Success + analysis
                Orch->>DB: UPDATE status=completed
                Orch-->>UI: 200 Success
            else Emotional FAIL
                AC-->>Orch: Error
                Orch->>DB: UPDATE status=failed, step=emotional-analysis
                Orch-->>UI: 500 Emotional failed (eye-tracking OK)
            end
        else Eye-tracking FAIL
            ET-->>Orch: Error
            Orch->>DB: UPDATE status=failed, step=eye-tracking
            Orch-->>UI: 500 Eye-tracking failed (pipeline stopped)
        end
    end
```

## Cas d'usage

### 1. Première analyse
```javascript
const { data } = await supabase.functions.invoke('orchestrate-analysis', {
  body: { creative_id: 'uuid' }
});
// → Démarre pipeline complet
```

### 2. Analyse déjà en cours
```javascript
const { data } = await supabase.functions.invoke('orchestrate-analysis', {
  body: { creative_id: 'uuid' }
});
// → Retourne status: 'already_running' avec current_step
```

### 3. Relance après échec
```javascript
const { data } = await supabase.functions.invoke('orchestrate-analysis', {
  body: { creative_id: 'uuid', force_restart: true }
});
// → Force nouveau démarrage même si une exécution existe
```

## Logs et Debugging

### Logs Edge Function
- `🎯 Orchestrateur pipeline pour creative_id: ...`
- `✅ Nouvelle exécution créée: ...`
- `📊 ÉTAPE 1/2: Démarrage Eye-Tracking analysis...`
- `✅ ÉTAPE 1/2 COMPLÉTÉE: Eye-Tracking stocké`
- `🧠 ÉTAPE 2/2: Démarrage Analyse Émotionnelle...`
- `✅ ÉTAPE 2/2 COMPLÉTÉE: Analyse émotionnelle terminée`
- `🎉 PIPELINE COMPLET: Toutes les étapes réussies`

### Monitoring
```sql
-- Voir toutes les exécutions en cours
SELECT * FROM analysis_executions WHERE status = 'running';

-- Voir les échecs récents
SELECT * FROM analysis_executions 
WHERE status = 'failed' 
ORDER BY failed_at DESC 
LIMIT 10;
```

## Sécurité

- ✅ RLS activé sur `analysis_executions`
- ✅ Admins : accès total
- ✅ Users : lecture seule
- ✅ Nettoyage automatique des anciennes exécutions (24h)

## Modèles AI utilisés

- **Vertex AI Vision API** : Détection objets, textes, visages, couleurs
- **Gemini 2.0 Flash Experimental** : Analyse cognitive, scoring, recommandations

## Points d'attention

1. **Ne jamais modifier l'ordre des étapes** dans le code
2. **Toujours vérifier l'idempotence** avant de créer une nouvelle exécution
3. **Logger toutes les erreurs** avec contexte détaillé
4. **Nettoyer régulièrement** la table `analysis_executions`
