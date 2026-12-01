/**
 * Vertex AI Vision API Helper
 * Provides advanced visual analysis capabilities
 */

export interface VertexAIObject {
  name: string;
  confidence: number;
  boundingBox: {
    vertices: Array<{ x: number; y: number }>;
  };
}

export interface VertexAIText {
  text: string;
  confidence: number;
  boundingBox: {
    vertices: Array<{ x: number; y: number }>;
  };
}

export interface VertexAIFace {
  confidence: number;
  emotions: {
    joy: number;
    sorrow: number;
    anger: number;
    surprise: number;
  };
  boundingBox: {
    vertices: Array<{ x: number; y: number }>;
  };
}

export interface VertexAIColor {
  color: { red: number; green: number; blue: number };
  pixelFraction: number;
  score: number;
}

export interface VertexAILogo {
  description: string;
  score: number;
  boundingPoly: {
    vertices: Array<{ x: number; y: number }>;
  };
}

export interface VertexAIAnalysis {
  objects: VertexAIObject[];
  texts: VertexAIText[];
  faces: VertexAIFace[];
  colors: VertexAIColor[];
  logos: VertexAILogo[];
  labels: Array<{ description: string; score: number }>;
  readabilityRatio: number;
  visualCompetitionIndex: number;
  dominantEmotion: string;
  safeSearch?: {
    adult: string;
    spoof: string;
    medical: string;
    violence: string;
    racy: string;
  };
}

/**
 * Analyze image using Vertex AI Vision API
 */
export async function analyzeWithVertexAI(
  imageUrl: string,
  vertexApiKey: string
): Promise<VertexAIAnalysis> {
  try {
    // Fetch image and convert to base64
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch image: ${imageResponse.statusText}`);
    }
    
    const imageBuffer = await imageResponse.arrayBuffer();
    const base64Image = btoa(
      new Uint8Array(imageBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
    );

    // Call Vertex AI Vision API
    const visionUrl = `https://vision.googleapis.com/v1/images:annotate?key=${vertexApiKey}`;
    
    const visionResponse = await fetch(visionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [{
          image: { content: base64Image },
          features: [
            { type: 'OBJECT_LOCALIZATION', maxResults: 50 },
            { type: 'TEXT_DETECTION' },
            { type: 'FACE_DETECTION', maxResults: 20 },
            { type: 'IMAGE_PROPERTIES' },
            { type: 'LOGO_DETECTION', maxResults: 10 },
            { type: 'LABEL_DETECTION', maxResults: 20 },
            { type: 'SAFE_SEARCH_DETECTION' },
          ],
        }],
      }),
    });

    if (!visionResponse.ok) {
      const errorText = await visionResponse.text();
      console.error('Vertex AI Vision API error:', errorText);
      // Fallback: return empty analysis to allow pipeline continuation
      return {
        objects: [],
        texts: [],
        faces: [],
        colors: [],
        logos: [],
        labels: [],
        readabilityRatio: 0,
        visualCompetitionIndex: 0,
        dominantEmotion: 'neutral',
        safeSearch: undefined,
      };
    }

    const visionData = await visionResponse.json();
    const annotations = visionData.responses[0];

    // Extract data
    const objects = (annotations.localizedObjectAnnotations || []).map((obj: any) => ({
      name: obj.name,
      confidence: obj.score,
      boundingBox: obj.boundingPoly,
    }));

    const texts = (annotations.textAnnotations || []).slice(1).map((text: any) => ({
      text: text.description,
      confidence: text.score || 0.9,
      boundingBox: text.boundingPoly,
    }));

    const faces = (annotations.faceAnnotations || []).map((face: any) => ({
      confidence: face.detectionConfidence,
      emotions: {
        joy: getLikelihood(face.joyLikelihood),
        sorrow: getLikelihood(face.sorrowLikelihood),
        anger: getLikelihood(face.angerLikelihood),
        surprise: getLikelihood(face.surpriseLikelihood),
      },
      boundingBox: face.boundingPoly,
    }));

    const colors = (annotations.imagePropertiesAnnotation?.dominantColors?.colors || []).map((c: any) => ({
      color: c.color,
      pixelFraction: c.pixelFraction,
      score: c.score,
    }));

    const logos = (annotations.logoAnnotations || []).map((logo: any) => ({
      description: logo.description,
      score: logo.score,
      boundingPoly: logo.boundingPoly,
    }));

    const labels = (annotations.labelAnnotations || []).map((label: any) => ({
      description: label.description,
      score: label.score,
    }));

    const safeSearch = annotations.safeSearchAnnotation ? {
      adult: annotations.safeSearchAnnotation.adult,
      spoof: annotations.safeSearchAnnotation.spoof,
      medical: annotations.safeSearchAnnotation.medical,
      violence: annotations.safeSearchAnnotation.violence,
      racy: annotations.safeSearchAnnotation.racy,
    } : undefined;

    // Calculate Readability Ratio
    const readabilityRatio = calculateReadabilityRatio(texts, objects);

    // Calculate Visual Competition Index
    const visualCompetitionIndex = calculateVisualCompetitionIndex(objects, texts, faces);

    // Determine dominant emotion
    const dominantEmotion = getDominantEmotion(faces);

    return {
      objects,
      texts,
      faces,
      colors,
      logos,
      labels,
      readabilityRatio,
      visualCompetitionIndex,
      dominantEmotion,
      safeSearch,
    };
  } catch (error) {
    console.error('Error in analyzeWithVertexAI, using fallback:', error);
    return {
      objects: [],
      texts: [],
      faces: [],
      colors: [],
      logos: [],
      labels: [],
      readabilityRatio: 0,
      visualCompetitionIndex: 0,
      dominantEmotion: 'neutral',
      safeSearch: undefined,
    };
  }
}

/**
 * Convert emotion likelihood to numeric score
 */
function getLikelihood(likelihood: string): number {
  const map: Record<string, number> = {
    'VERY_UNLIKELY': 0.1,
    'UNLIKELY': 0.3,
    'POSSIBLE': 0.5,
    'LIKELY': 0.7,
    'VERY_LIKELY': 0.9,
  };
  return map[likelihood] || 0.5;
}

/**
 * Calculate Readability Ratio
 * Based on text size, contrast, and density
 */
function calculateReadabilityRatio(texts: VertexAIText[], objects: VertexAIObject[]): number {
  if (texts.length === 0) return 0;

  // Calculate average text area
  const totalTextArea = texts.reduce((sum, text) => {
    const box = text.boundingBox.vertices;
    if (!box || box.length < 3) return sum;
    const width = Math.abs(box[1].x - box[0].x);
    const height = Math.abs(box[2].y - box[0].y);
    return sum + (width * height);
  }, 0);

  const avgTextArea = totalTextArea / texts.length;
  const avgTextSize = Math.sqrt(avgTextArea);

  // Estimate contrast (simplified: based on confidence)
  const avgConfidence = texts.reduce((sum, t) => sum + t.confidence, 0) / texts.length;

  // Visual density (objects competing with text)
  const visualDensity = objects.length / 100; // Normalized

  // Formula: (size * contrast) / (1 + density)
  const readability = (avgTextSize * avgConfidence) / (1 + visualDensity);
  
  // Normalize to 0-1 scale
  return Math.min(1, readability / 50);
}

/**
 * Calculate Visual Competition Index
 * Number of distinct elements / total visual space
 */
function calculateVisualCompetitionIndex(
  objects: VertexAIObject[],
  texts: VertexAIText[],
  faces: VertexAIFace[]
): number {
  const totalElements = objects.length + texts.length + faces.length;
  
  // Estimate total visual area occupied (simplified)
  let totalArea = 0;
  
  const calculateArea = (box: { vertices: Array<{ x: number; y: number }> }) => {
    if (!box.vertices || box.vertices.length < 3) return 0;
    const width = Math.abs(box.vertices[1].x - box.vertices[0].x);
    const height = Math.abs(box.vertices[2].y - box.vertices[0].y);
    return width * height;
  };

  objects.forEach(obj => {
    totalArea += calculateArea(obj.boundingBox);
  });

  texts.forEach(text => {
    totalArea += calculateArea(text.boundingBox);
  });

  faces.forEach(face => {
    totalArea += calculateArea(face.boundingBox);
  });

  // VCI = elements density relative to occupied space
  // Normalize assuming image is 1000x1000 px
  const normalizedArea = totalArea / (1000 * 1000);
  const vci = totalElements / (normalizedArea * 100 + 1);
  
  // Return normalized 0-1 scale
  return Math.min(1, vci / 10);
}

/**
 * Determine dominant emotion from faces
 */
function getDominantEmotion(faces: VertexAIFace[]): string {
  if (faces.length === 0) return 'neutral';

  const emotionScores = {
    joy: 0,
    sorrow: 0,
    anger: 0,
    surprise: 0,
  };

  faces.forEach(face => {
    emotionScores.joy += face.emotions.joy;
    emotionScores.sorrow += face.emotions.sorrow;
    emotionScores.anger += face.emotions.anger;
    emotionScores.surprise += face.emotions.surprise;
  });

  // Average across faces
  Object.keys(emotionScores).forEach(key => {
    emotionScores[key as keyof typeof emotionScores] /= faces.length;
  });

  // Map to friendly names
  const emotionMap: Record<string, string> = {
    joy: 'alegria',
    sorrow: 'tristeza',
    anger: 'raiva',
    surprise: 'surpresa',
  };

  const maxEmotion = Object.entries(emotionScores).reduce((max, [emotion, score]) => 
    score > max.score ? { emotion, score } : max
  , { emotion: 'joy', score: 0 });

  return maxEmotion.score > 0.3 ? emotionMap[maxEmotion.emotion] : 'neutro';
}
