import { useState, useEffect } from 'react';

const rainbowColors = [
  '#FF0000', // Rouge
  '#FF7F00', // Orange
  '#FFFF00', // Jaune
  '#00FF00', // Vert
  '#0000FF', // Bleu
  '#4B0082', // Indigo
  '#9400D3', // Violet
];

const phrases = [
  // 💼 Profissionais / neutras
  "Processando os dados criativos...",
  "Avaliando cada detalhe...",
  "Executando análise de performance...",
  "Extraindo insights da criação...",
  "Coletando métricas e comparativos...",
  "Verificando consistência e clareza...",
  "Calculando o score criativo...",
  "Validando os critérios de avaliação...",
  "Gerando relatório de resultados...",
  "Interpretando o comportamento da peça...",
  "Correlacionando emoção e desempenho...",
  "Ajustando parâmetros de qualidade...",
  "Simulando cenários de performance...",
  "Recalculando o impacto da criação...",
  "Sincronizando dados com o modelo...",
  
  // 🎨 Criativas / humanas
  "Deixa que eu sinto a vibe da sua peça...",
  "Captando o ritmo e a emoção...",
  "Escutando o que essa criação quer dizer...",
  "Medindo o brilho criativo em tempo real...",
  "Olhando pra cada pixel com carinho...",
  "Tentando entender se isso emociona mesmo...",
  "Ajustando o compasso da criatividade...",
  "Ouvindo a trilha sonora da sua ideia...",
  "Fazendo uma leitura energética da arte...",
  "De olho no storytelling... sem spoiler!",
  
  // 😄 Engraçadas / leves
  "Peraí que tô de lupa e café na mão...",
  "Rodando IA e um pouco de curiosidade humana...",
  "Analisando com amor e um pouquinho de caos...",
  "Vendo se essa peça é um hit ou um meme...",
  "Espera aí, minha CPU tá sentindo a emoção...",
  "Tá quase: só mais uns neurônios processando...",
  "Buscando a faísca criativa escondida...",
  "Fazendo a fofoca dos pixels...",
  "Avaliando o drama e a luz da sua arte...",
  "Traduzindo emoção em números (e vice-versa)...",
  
  // 🧠 Tech / IA-centradas
  "Modelos rodando... criatividade sendo decodificada.",
  "IA calibrando percepção emocional.",
  "Clusterizando sentimentos e padrões visuais.",
  "Correlacionando dados de atenção e impacto.",
  "Neural net em modo concentração máxima.",
  "Processando sinais criativos multicanais.",
  "Detectando padrões de engajamento...",
  "Criando um mapa cognitivo da sua campanha.",
  "Ajustando pesos de scoring conforme aprendizado.",
  "Otimizando matriz criativa... quase lá!",
  
  // 💬 Tons leves / empáticos
  "Segura aí — tô mergulhando nessa criação.",
  "Respirando fundo pra entender essa ideia.",
  "Já volto, tô sentindo a emoção da peça.",
  "Só mais um segundo, quase encontrei o insight.",
  "Processando com alma e algoritmo.",
];

export const AnimatedLogoLoader = () => {
  const [currentColorIndex, setCurrentColorIndex] = useState(0);
  const [currentPhraseIndex, setCurrentPhraseIndex] = useState(0);

  useEffect(() => {
    const colorInterval = setInterval(() => {
      setCurrentColorIndex((prev) => (prev + 1) % rainbowColors.length);
    }, 3000); // Change color every 3 seconds

    return () => clearInterval(colorInterval);
  }, []);

  useEffect(() => {
    const phraseInterval = setInterval(() => {
      setCurrentPhraseIndex((prev) => (prev + 1) % phrases.length);
    }, 7000); // Change phrase every 7 seconds

    return () => clearInterval(phraseInterval);
  }, []);

  return (
    <div className="text-center flex flex-col items-center justify-center p-6">
      <div className="relative w-24 h-24 mx-auto mb-4">
        <svg 
          width="100%" 
          height="100%" 
          viewBox="0 0 445 298" 
          xmlns="http://www.w3.org/2000/svg"
          className="animate-pulse"
        >
          <g transform="translate(-444 -1031)">
            <g>
              <path 
                d="M887 1180.5C887 1261.41 820.961 1327 739.502 1327 658.038 1327 592 1261.41 592 1180.5 592 1099.59 658.038 1034 739.502 1034 820.961 1034 887 1099.59 887 1180.5" 
                fill={rainbowColors[currentColorIndex]}
                fillRule="evenodd" 
                fillOpacity="1"
                style={{ transition: 'fill 1s ease-in-out' }}
              />
              <path 
                d="M592 1327C510.814 1327 445 1261.41 445 1180.5 445 1099.59 510.814 1034 592 1034L592 1327Z" 
                fill={rainbowColors[currentColorIndex]}
                fillRule="evenodd" 
                fillOpacity="1"
                style={{ transition: 'fill 1s ease-in-out' }}
              />
            </g>
          </g>
        </svg>
      </div>
      <p className="text-white text-sm font-medium max-w-xs text-center" style={{ transition: 'opacity 0.5s ease-in-out' }}>
        {phrases[currentPhraseIndex]}
      </p>
    </div>
  );
};
