# CreativeProve

Aplicação que avalia criativos publicitários (imagens e vídeos) com IA: estima
para onde o olhar vai, cruza o criativo com targets cadastrados e calcula uma
nota (CRS+). O código veio de um export do projeto CreativeIndex na Lovable e
está sendo reconstruído aqui.

- **Frontend:** React, Vite, TypeScript, Tailwind, shadcn/ui (`src/`)
- **Backend:** Supabase: banco Postgres com RLS (`supabase/migrations/`) e
  funções de servidor em Deno (`supabase/functions/`)
- **IA:** Gemini, pelo Google AI Studio e pelo gateway da Lovable

## Rodar localmente

```bash
npm install
```

```bash
cp .env.example .env
```

Preencha o `.env` com a URL e a chave pública do projeto Supabase e depois:

```bash
npm run dev
```

O frontend sozinho não faz análises: elas dependem das funções de servidor
publicadas em um projeto Supabase com os segredos abaixo.

## Segredos das funções de servidor

| Segredo | Usado por |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | todas (fornecidos pelo Supabase) |
| `GOOGLE_AI_STUDIO_API_KEY` | análise de imagem, de vídeo e de targets, scoring |
| `LOVABLE_API_KEY` | eye tracking de imagem, ressonância, insights, geração de imagem e de headlines, chat |

A `LOVABLE_API_KEY` só existe dentro da Lovable. Fora dela, as 12 funções que
a usam precisam ser apontadas para outro provedor.

## Primeiro administrador

Usuários são criados por um admin na tela de gestão de usuários. Para promover
o primeiro, rode no SQL do Supabase, trocando o e-mail:

```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role FROM auth.users WHERE email = 'voce@exemplo.com';
```

## Segurança

- Toda função de servidor confirma quem chama antes de fazer qualquer coisa
  (`supabase/functions/_shared/auth.ts`): aceita a sessão de um usuário logado
  ou a chamada interna de outra função, e responde 401 no resto.
- Análise de targets, extração de critérios de checklist e o modo de teste de
  prompts exigem o papel `admin`.
- `verify_jwt` continua `false` no `config.toml` de propósito: a verificação é
  feita no código, que também cobre papéis e chamadas entre funções.
- As tabelas só são legíveis por usuários logados; escrita segue as políticas
  de RLS (admin gerencia tudo, usuário edita os próprios criativos).

## O que os números significam

Nenhum participante é medido. O "eye tracking" é uma **estimativa feita por um
modelo de IA** que olha a peça; as notas derivam dessa estimativa.

Regra do código de vídeo (`supabase/functions/analyze-video/`): o que não pôde
ser medido é gravado como `null` e aparece como "Não disponível". Não há valor
aleatório nem padrão plausível no lugar, e a nota é recalculada só com os
componentes que existem. Cada análise registra de onde veio
(`frame_analysis_summary`: origem, frames analisados, áudio disponível).

### Limitações conhecidas

Pontos que continuam aproximados e pedem decisão de metodologia:

- **Zonas seguras por plataforma:** as margens em `SAFE_ZONE_MARGINS`
  (`metrics.ts`) são suposições: 14% em cima e embaixo para Stories, 5% em
  todas as bordas para feed e YouTube.
- **Ritmo de edição:** `cuts_per_min` é derivado da variação de saliência
  entre frames, não de cortes detectados.
- **Eye tracking de imagem:** intensidade dos átomos segue a ordem de fixação
  (100, 92, 84...), e confiança, duração de fixação e três índices avançados
  são constantes fixas em `analyze-eye-tracking`.
- **CRS+:** quando um insumo falta, a fórmula usa padrões fixos (por exemplo,
  70 para saliência do CTA, 80 para legibilidade).
- **Resolução de username no login:** `resolve-username` devolve o e-mail de
  um username a quem perguntar, antes do login.

## Testes

```bash
npm run test:functions
```

Roda, sem rede e sem chaves, os testes das funções de servidor: o controle de
acesso de todas elas e a análise de vídeo de ponta a ponta com respostas
simuladas do Gemini.

```bash
npm run build
```

## Documentos antigos

`ORCHESTRATION.md` descreve o pipeline de análise como era em uma versão
anterior; confira com `supabase/functions/orchestrate-analysis/index.ts`.
