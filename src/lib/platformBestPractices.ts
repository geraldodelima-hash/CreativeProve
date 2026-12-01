/**
 * Meilleures pratiques par plateforme
 * Documentation des règles et contraintes pour chaque plateforme publicitaire
 */

export interface PlatformRule {
  key: string;
  label: string;
  value: string;
  priority: 'critical' | 'recommended' | 'optional';
  description: string;
}

export interface PlatformBestPractices {
  platform: string;
  displayName: string;
  rules: PlatformRule[];
  summary: string;
}

export const PLATFORM_BEST_PRACTICES: Record<string, PlatformBestPractices> = {
  tiktok: {
    platform: 'tiktok',
    displayName: 'TikTok',
    summary: 'Vidéo verticale obligatoire, hook <2s, texte <20%, logo visible <1.5s, VCI≤0.5.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Vidéo obligatoire',
        priority: 'critical',
        description: 'TikTok est une plateforme 100% vidéo, les images statiques ne sont pas supportées'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '9:16 (vertical)',
        priority: 'critical',
        description: 'Format vertical plein écran pour mobile'
      },
      {
        key: 'hook',
        label: 'Hook visuel',
        value: '< 2 secondes',
        priority: 'critical',
        description: 'Capter l\'attention dans les 2 premières secondes, sinon skip immédiat'
      },
      {
        key: 'duration',
        label: 'Durée optimale',
        value: '7-21 secondes',
        priority: 'recommended',
        description: 'Sweet spot pour engagement maximal'
      },
      {
        key: 'text_coverage',
        label: 'Couverture texte',
        value: '< 20% de l\'écran',
        priority: 'recommended',
        description: 'Privilégier le visuel et l\'audio, texte en complément'
      },
      {
        key: 'logo_visibility',
        label: 'Visibilité logo',
        value: '< 1.5 seconde',
        priority: 'recommended',
        description: 'Logo visible rapidement pour mémorisation marque'
      },
      {
        key: 'vci',
        label: 'Visual Competition Index',
        value: '≤ 0.5',
        priority: 'recommended',
        description: 'Éviter la surcharge visuelle, garder le focus clair'
      },
      {
        key: 'sound',
        label: 'Audio',
        value: 'Musique tendance + voix',
        priority: 'optional',
        description: 'Utiliser des trends audio pour booster la découvrabilité'
      }
    ]
  },
  youtube: {
    platform: 'youtube',
    displayName: 'YouTube',
    summary: 'Vidéo horizontale 16:9, branding <3s, sous-titres propres, rythme fluide.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Vidéo obligatoire',
        priority: 'critical',
        description: 'YouTube est une plateforme vidéo'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '16:9 (horizontal)',
        priority: 'critical',
        description: 'Format horizontal standard pour desktop et TV'
      },
      {
        key: 'branding',
        label: 'Branding',
        value: '< 3 secondes',
        priority: 'recommended',
        description: 'Présenter la marque rapidement avant le skip'
      },
      {
        key: 'duration',
        label: 'Durée',
        value: '30-60 secondes optimal',
        priority: 'recommended',
        description: 'Format mid-form pour équilibrer engagement et message'
      },
      {
        key: 'subtitles',
        label: 'Sous-titres',
        value: 'Fortement recommandé',
        priority: 'recommended',
        description: 'Beaucoup d\'utilisateurs regardent sans son'
      },
      {
        key: 'rhythm',
        label: 'Rythme',
        value: 'Fluide et narratif',
        priority: 'recommended',
        description: 'Structure claire avec intro, développement, conclusion'
      }
    ]
  },
  youtube_shorts: {
    platform: 'youtube_shorts',
    displayName: 'YouTube Shorts',
    summary: 'Vidéo verticale 9:16, hook <2s, durée <60s, rythme dynamique.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Vidéo obligatoire',
        priority: 'critical',
        description: 'Format court vertical'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '9:16 (vertical)',
        priority: 'critical',
        description: 'Format mobile vertical'
      },
      {
        key: 'duration',
        label: 'Durée maximale',
        value: '< 60 secondes',
        priority: 'critical',
        description: 'Contrainte technique Shorts'
      },
      {
        key: 'hook',
        label: 'Hook visuel',
        value: '< 2 secondes',
        priority: 'critical',
        description: 'Capter l\'attention immédiatement'
      },
      {
        key: 'rhythm',
        label: 'Rythme',
        value: 'Dynamique et rapide',
        priority: 'recommended',
        description: 'Cuts fréquents, mouvement constant'
      }
    ]
  },
  meta: {
    platform: 'meta',
    displayName: 'Meta (Facebook & Instagram)',
    summary: 'Image ou vidéo 1:1/4:5, contraste fort, texte lisible, CTA bien placé.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Image ou Vidéo',
        priority: 'critical',
        description: 'Les deux formats sont supportés'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '1:1, 4:5, 16:9, 9:16',
        priority: 'recommended',
        description: 'Carré (1:1) ou portrait (4:5) performent bien en feed'
      },
      {
        key: 'text',
        label: 'Texte',
        value: 'Lisible et contrasté',
        priority: 'critical',
        description: 'Texte doit être lisible sur mobile sans zoom'
      },
      {
        key: 'cta',
        label: 'CTA',
        value: 'Zone inférieure centrale',
        priority: 'recommended',
        description: 'Placer le CTA dans la zone naturelle de scroll'
      },
      {
        key: 'branding',
        label: 'Branding',
        value: 'Logo visible <2s',
        priority: 'recommended',
        description: 'Mémorisation marque importante sur feed rapide'
      },
      {
        key: 'video_duration',
        label: 'Durée vidéo',
        value: '6-15 secondes optimal',
        priority: 'optional',
        description: 'Format court pour engagement feed'
      }
    ]
  },
  meta_reels: {
    platform: 'meta_reels',
    displayName: 'Meta Reels',
    summary: 'Vidéo verticale 9:16, hook <2s, durée 7-90s, texte minimal.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Vidéo obligatoire',
        priority: 'critical',
        description: 'Format Reels vidéo uniquement'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '9:16 (vertical)',
        priority: 'critical',
        description: 'Format vertical plein écran'
      },
      {
        key: 'hook',
        label: 'Hook visuel',
        value: '< 2 secondes',
        priority: 'critical',
        description: 'Capter l\'attention immédiatement'
      },
      {
        key: 'duration',
        label: 'Durée',
        value: '7-90 secondes',
        priority: 'recommended',
        description: 'Entre 7s minimum et 90s maximum'
      },
      {
        key: 'text',
        label: 'Texte',
        value: 'Minimal (<15%)',
        priority: 'recommended',
        description: 'Privilégier le contenu visuel et audio'
      }
    ]
  },
  linkedin: {
    platform: 'linkedin',
    displayName: 'LinkedIn',
    summary: 'Contenu sobre, priorité à la clarté, lisibilité ≥80, ton professionnel.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Image ou Vidéo',
        priority: 'critical',
        description: 'Les deux formats sont supportés'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '1:1 ou 16:9',
        priority: 'recommended',
        description: 'Formats standard professionnels'
      },
      {
        key: 'readability',
        label: 'Lisibilité',
        value: '≥ 80/100',
        priority: 'critical',
        description: 'Texte parfaitement lisible, audience B2B exigeante'
      },
      {
        key: 'tone',
        label: 'Ton',
        value: 'Professionnel et sobre',
        priority: 'critical',
        description: 'Éviter les effets trop créatifs, privilégier la clarté'
      },
      {
        key: 'clarity',
        label: 'Clarté du message',
        value: 'Explicite et direct',
        priority: 'recommended',
        description: 'Message clair sans second degré'
      },
      {
        key: 'branding',
        label: 'Branding',
        value: 'Logo et nom entreprise visibles',
        priority: 'recommended',
        description: 'Crédibilité B2B importante'
      }
    ]
  },
  pinterest: {
    platform: 'pinterest',
    displayName: 'Pinterest',
    summary: 'Image verticale 2:3, émotion aspirante, fort contraste.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Image (vidéo possible)',
        priority: 'critical',
        description: 'Pinterest est principalement visuel statique'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '2:3 (vertical)',
        priority: 'critical',
        description: 'Format vertical pour maximiser l\'espace feed'
      },
      {
        key: 'emotion',
        label: 'Émotion',
        value: 'Aspirante et inspirante',
        priority: 'recommended',
        description: 'Pinterest est une plateforme d\'inspiration'
      },
      {
        key: 'contrast',
        label: 'Contraste',
        value: 'Très élevé',
        priority: 'recommended',
        description: 'Se démarquer dans un feed dense'
      },
      {
        key: 'text',
        label: 'Texte',
        value: 'Titre court et accrocheur',
        priority: 'recommended',
        description: 'Texte overlay pour contextualiser'
      }
    ]
  },
  display: {
    platform: 'display',
    displayName: 'Display (Google Display Network)',
    summary: 'Image statique, texte minimal, CTA saillant, logo intégré au flux visuel.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Image statique',
        priority: 'critical',
        description: 'Format display classique'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '16:9, 1:1, 728×90, 300×250',
        priority: 'critical',
        description: 'Formats IAB standards'
      },
      {
        key: 'text',
        label: 'Texte',
        value: 'Minimal et impactant',
        priority: 'critical',
        description: 'Message ultra-concis, espace limité'
      },
      {
        key: 'cta',
        label: 'CTA',
        value: 'Très saillant',
        priority: 'critical',
        description: 'Bouton CTA doit ressortir fortement'
      },
      {
        key: 'logo',
        label: 'Logo',
        value: 'Intégré au flux visuel',
        priority: 'recommended',
        description: 'Logo présent mais pas dominant'
      },
      {
        key: 'file_size',
        label: 'Poids fichier',
        value: '< 150 KB',
        priority: 'recommended',
        description: 'Optimisation chargement important'
      }
    ]
  },
  x: {
    platform: 'x',
    displayName: 'X (Twitter)',
    summary: 'Impact immédiat <1s, texte court, composition équilibrée.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Image ou Vidéo',
        priority: 'critical',
        description: 'Les deux formats supportés'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '16:9, 1:1, 4:5',
        priority: 'recommended',
        description: 'Formats standard timeline'
      },
      {
        key: 'impact',
        label: 'Impact',
        value: '< 1 seconde',
        priority: 'critical',
        description: 'Timeline rapide, impact immédiat requis'
      },
      {
        key: 'text',
        label: 'Texte',
        value: 'Court et percutant',
        priority: 'recommended',
        description: 'Message concis, lecture rapide'
      },
      {
        key: 'composition',
        label: 'Composition',
        value: 'Équilibrée et centrée',
        priority: 'recommended',
        description: 'Focus central pour petites tailles'
      }
    ]
  },
  snapchat: {
    platform: 'snapchat',
    displayName: 'Snapchat',
    summary: 'Vidéo ou image verticale 9:16, créativité forte, interaction native.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Image ou Vidéo',
        priority: 'critical',
        description: 'Les deux formats supportés'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '9:16 (vertical)',
        priority: 'critical',
        description: 'Format vertical plein écran'
      },
      {
        key: 'creativity',
        label: 'Créativité',
        value: 'Très élevée',
        priority: 'recommended',
        description: 'Audience jeune, créativité appréciée'
      },
      {
        key: 'interaction',
        label: 'Interaction',
        value: 'Swipe-up natif',
        priority: 'recommended',
        description: 'Intégrer CTA swipe-up'
      }
    ]
  },
  dooh: {
    platform: 'dooh',
    displayName: 'DOOH (Digital Out Of Home)',
    summary: 'Message ultra-simple, lisible à distance, contraste maximal.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Image ou Vidéo',
        priority: 'critical',
        description: 'Selon support'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '16:9, 9:16, 1:1',
        priority: 'recommended',
        description: 'Varie selon écran'
      },
      {
        key: 'readability',
        label: 'Lisibilité',
        value: 'À distance (3-5m)',
        priority: 'critical',
        description: 'Texte lisible loin, police très grande'
      },
      {
        key: 'message',
        label: 'Message',
        value: 'Ultra-simple (3-5 mots max)',
        priority: 'critical',
        description: 'Lecture en 1-2 secondes'
      },
      {
        key: 'contrast',
        label: 'Contraste',
        value: 'Maximal',
        priority: 'critical',
        description: 'Visibilité en extérieur, forte luminosité'
      }
    ]
  },
  spotify: {
    platform: 'spotify',
    displayName: 'Spotify',
    summary: 'Image ou vidéo, identité marque forte, cohérence audio-visuel.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Image ou Vidéo',
        priority: 'critical',
        description: 'Les deux formats supportés'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '1:1 ou 16:9',
        priority: 'recommended',
        description: 'Formats standard app'
      },
      {
        key: 'branding',
        label: 'Identité marque',
        value: 'Forte et reconnaissable',
        priority: 'recommended',
        description: 'Contexte audio, branding visuel important'
      },
      {
        key: 'audio_visual_sync',
        label: 'Sync audio-visuel',
        value: 'Cohérent',
        priority: 'recommended',
        description: 'Aligner message visuel et audio'
      }
    ]
  },
  twitch: {
    platform: 'twitch',
    displayName: 'Twitch / Kick',
    summary: 'Vidéo 16:9, ton gaming/décontracté, hook immédiat.',
    rules: [
      {
        key: 'media_type',
        label: 'Type de média',
        value: 'Vidéo obligatoire',
        priority: 'critical',
        description: 'Plateforme streaming vidéo'
      },
      {
        key: 'ratio',
        label: 'Format',
        value: '16:9 (horizontal)',
        priority: 'critical',
        description: 'Format standard streaming'
      },
      {
        key: 'tone',
        label: 'Ton',
        value: 'Gaming/décontracté',
        priority: 'recommended',
        description: 'Audience jeune, ton authentique'
      },
      {
        key: 'hook',
        label: 'Hook',
        value: 'Immédiat et percutant',
        priority: 'critical',
        description: 'Capter attention entre contenu live'
      }
    ]
  }
};

/**
 * Récupère les meilleures pratiques pour une plateforme
 */
export function getBestPractices(platform: string): PlatformBestPractices | null {
  return PLATFORM_BEST_PRACTICES[platform] || null;
}

/**
 * Vérifie si une règle est respectée
 */
export function checkRule(
  platform: string,
  ruleKey: string,
  actualValue: any
): { compliant: boolean; message: string } {
  const practices = getBestPractices(platform);
  if (!practices) return { compliant: true, message: 'Plateforme inconnue' };

  const rule = practices.rules.find(r => r.key === ruleKey);
  if (!rule) return { compliant: true, message: 'Règle inconnue' };

  // Logique de vérification simplifiée (à étendre selon besoin)
  return {
    compliant: true, // À implémenter selon le type de règle
    message: rule.description
  };
}
