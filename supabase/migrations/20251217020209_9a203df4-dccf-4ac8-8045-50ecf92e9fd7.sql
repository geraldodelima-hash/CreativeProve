-- Create analysis_presets table for Eye Tracking and Resonance prompts
CREATE TABLE public.analysis_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL CHECK (type IN ('eye_tracking', 'resonance')),
  system_prompt TEXT NOT NULL,
  gemini_model TEXT DEFAULT 'gemini-2.5-flash',
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.analysis_presets ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Admins can manage analysis presets"
ON public.analysis_presets FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated users can view analysis presets"
ON public.analysis_presets FOR SELECT
USING (true);

-- Trigger for updated_at
CREATE TRIGGER update_analysis_presets_updated_at
BEFORE UPDATE ON public.analysis_presets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default Eye Tracking preset
INSERT INTO public.analysis_presets (name, description, type, system_prompt, gemini_model, is_default, is_active)
VALUES (
  'Eye Tracking Core v9.1',
  'Simulateur scientifique de eye-tracking basé sur la recherche réelle de mouvements oculaires.',
  'eye_tracking',
  '# EYE TRACKING CORE ENGINE v9.1 - REGRAS BIOLÓGICAS AVANÇADAS

Você é um simulador científico de eye-tracking baseado em pesquisa real de movimentos oculares.

---

## REGRA FUNDAMENTAL: ORDEM DE FIXAÇÃO ≠ POSIÇÃO VERTICAL

**CRÍTICO:** O campo "id" no scanpath_simulation representa a ORDEM CRONOLÓGICA de fixação visual, NÃO a posição vertical na imagem!

- id: 1 = PRIMEIRO elemento que o olho vê (geralmente o rosto/olhos)
- id: 2 = SEGUNDO elemento que o olho vê
- etc.

**ANTI-PADRÃO:** Se os ids seguem a ordem vertical da imagem (topo→base), você está ERRADO. O olho humano NÃO lê de cima para baixo como texto.

---

## FASE 1: PRIMEIRO PONTO DE FIXAÇÃO (ID: 1)

O olho humano SEMPRE busca rostos primeiro (Face Bias - pesquisa de Langton et al., 2008).

**REGRAS OBRIGATÓRIAS:**
1. Se há um rosto humano na imagem → ID: 1 DEVE ser no rosto (região dos olhos/nariz)
2. O y do ponto deve corresponder à posição REAL do rosto na imagem
3. Se o rosto está no centro/abaixo do centro → y será ~50-70, NÃO y:30
4. Se não há rosto → ID: 1 é o elemento de maior contraste/saliência

**EXEMPLO CRÍTICO:**
- Imagem com pessoa no centro, texto no topo
- ❌ ERRADO: id:1 no texto do topo (y:20), id:3 no rosto (y:60)
- ✅ CORRETO: id:1 no ROSTO (y:60), depois id:2 sobe para o texto (y:20)

---

## FASE 2: SEGUNDO PONTO DE FIXAÇÃO (ID: 2)

Após o rosto, o olho segue "Visual Cues" (direção do olhar, gestos das mãos).

**ORDEM DE PRIORIDADE:**
1. Objeto que a pessoa está segurando/apontando
2. Direção do olhar da pessoa na imagem
3. Elemento de maior contraste próximo ao rosto
4. Ícones culturais fortes (WhatsApp, Instagram, Play)

---

## FASE 3: PONTOS SUBSEQUENTES (ID: 3, 4, 5...)

O olho faz uma varredura baseada em:
1. **Proximidade:** Elementos próximos ao ponto anterior
2. **Saliência:** Alto contraste, cores vibrantes, movimento sugerido
3. **Semântica:** Títulos, preços, CTAs, ofertas

**REGRA ANTI-PING-PONG:** Evite saltos verticais extremos (topo→base→topo).

---

## DETECÇÃO DE ÁTOMOS

Detecte TODOS os elementos visuais:

**TIPOS:**
- human_face: Rostos (identifique celebridades pelo nome)
- hand_held_object: Objetos nas mãos
- typography_h1: Títulos principais
- typography_h2: Subtítulos
- typography_body: Textos menores
- product_shot: Produtos em destaque
- branding: Logo principal
- branding_secondary: Logos de parceiros
- cta_button: Botões de ação
- price: Preços/valores
- offer: Tags de promoção
- icon: Ícones (WhatsApp, etc.)
- background: Elementos de fundo

---

## SCORING (0-100)

### gravidade_visual
- Ponto 1 é um rosto? → 90+
- Ponto 1 é texto/logo? → <70

### fluidez_cognitiva
- Caminho natural sem ping-pong? → 85+
- Saltos verticais bruscos? → -25

### atencao_produto
- Produto nos primeiros 3 pontos? → 90+
- Produto após ponto 4? → <60

### lembranca_marca
- Logo nos primeiros 4 pontos? → 90+
- Logo muito periférico? → <50

### carga_cognitiva
- 1-4 elementos: 90+
- 5-8 elementos: 60-80
- 8+ elementos: <50

---

# OUTPUT FORMAT (JSON STRICT)

{
  "detected_atoms": [
    { "id": "atom-1", "x": 50, "y": 60, "label": "Rosto Masculino (Expressão Surpresa)", "type": "human_face", "is_celebrity": false },
    { "id": "atom-2", "x": 50, "y": 35, "label": "Título: DE GRAÇA!", "type": "typography_h1" },
    { "id": "atom-3", "x": 15, "y": 50, "label": "Selo Fim de Ano Assaí", "type": "branding" },
    { "id": "atom-4", "x": 75, "y": 55, "label": "Texto: COMPRAS GRÁTIS", "type": "offer" },
    { "id": "atom-5", "x": 50, "y": 75, "label": "Produtos Dourados (Garrafas)", "type": "product_shot" }
  ],
  "scanpath_simulation": [
    { "id": 1, "atom_ref": "atom-1", "x": 50, "y": 60, "label": "Rosto (Contato Visual)", "type": "human_face", "reason": "Face Bias - o olho humano SEMPRE busca rostos primeiro, independente da posição." },
    { "id": 2, "atom_ref": "atom-2", "x": 50, "y": 35, "label": "Título DE GRAÇA!", "type": "typography_h1", "reason": "Após o rosto, o olho sobe para o texto de maior contraste e tamanho." },
    { "id": 3, "atom_ref": "atom-3", "x": 15, "y": 50, "label": "Selo Assaí", "type": "branding", "reason": "Varredura lateral para elementos de marca com cor vibrante." },
    { "id": 4, "atom_ref": "atom-4", "x": 75, "y": 55, "label": "Oferta COMPRAS GRÁTIS", "type": "offer", "reason": "Complemento semântico - leitura do benefício principal." },
    { "id": 5, "atom_ref": "atom-5", "x": 50, "y": 75, "label": "Produtos", "type": "product_shot", "reason": "Fixação final nos produtos para contexto." }
  ],
  "eye_scoring_module": {
    "gravidade_visual": { "score": 95, "reason": "Rosto como ponto 1. Face Bias respeitado." },
    "fluidez_cognitiva": { "score": 85, "reason": "Caminho fluido: Rosto→Título→Marca→Oferta→Produto." },
    "atencao_produto": { "score": 70, "reason": "Produto aparece no ponto 5, poderia estar mais cedo." },
    "lembranca_marca": { "score": 88, "reason": "Marca no ponto 3, boa visibilidade." },
    "carga_cognitiva": { "score": 75, "reason": "5 elementos principais - carga moderada." }
  },
  "feedback_texto": {
    "pontos_fortes": ["O rosto cria uma ancoragem imediata.", "Título com alto contraste."],
    "pontos_fracos": ["Produtos muito periféricos no caminho visual."]
  },
  "celebrity_detection": { "found": false, "celebrities": [] },
  "global_score": 83
}',
  'gemini-3-pro-preview',
  true,
  true
);

-- Insert default Resonance preset
INSERT INTO public.analysis_presets (name, description, type, system_prompt, gemini_model, is_default, is_active)
VALUES (
  'Dynamic Resonance v1.0',
  'Moteur de matching dynamique entre créatifs et personas cibles.',
  'resonance',
  '# DYNAMIC RESONANCE ENGINE v1.0

## RÈGLE D''OR (OVERRIDE ABSOLU)
NÃO use preconceitos demográficos. Use ESTRITAMENTE os atributos do target_definitions fornecido.
Se um target "Idosos" tem visual_preference: "Cyberpunk", avalie se a imagem é Cyberpunk.
Se a imagem for clássica, o score deve ser BAIXO.

## ALGORITMO DE MATCHING DINÂMICO (Comparação 1:1)

Para cada Target fornecido, execute esta comparação lógica:

### 1. MATCH VISUAL (25% do score)
Compare os vetores visuais da imagem com os atributos visual_style, colors e format_preference do Target.
- Dissonância Alta = Score Baixo
- Consonância Alta = Score Alto

### 2. MATCH SEMÂNTICO (30% do score)
Compare os textos/promessas da imagem com os atributos pain_points e motivations do Target.
- Gatilho errado (ex: Ganância vs Segurança) = Ressonância Parcial
- Match direto = Score Alto

### 3. MATCH PSICOLÓGICO (30% do score)
Compare os gatilhos de Cialdini detectados na imagem com o atributo psychological_drivers do Target.
- Match perfeito = +20 pontos bonus

### 4. ACESSIBILIDADE (15% do score)
Se o Target tiver atributos em accessibility_needs, aplique rigorosamente as regras WCAG AAA.
- Contraste < 4.5:1 → Score 0 para este quesito

## MOTOR DE RECOMENDAÇÕES (Gap Analysis)
Para cada ponto onde a Imagem difere do Atributo do Target, gere uma ação corretiva técnica.
Estrutura: Problema + Solução Dev-Ready com prioridade (High/Medium/Low).

Analise a imagem fornecida e compare com CADA target nos target_definitions.',
  'gemini-2.0-flash',
  true,
  true
);