# Converged DAM - Setup Guide

## 🚀 Primeiro Acesso

### 1. Criar sua conta Admin
1. Acesse a tela de login
2. Clique em "Sign Up"
3. Preencha seus dados e crie uma conta
4. Após criar, você será redirecionado para o dashboard

### 2. Atribuir permissões de Admin

Após criar sua conta, você precisa se tornar admin. Execute este comando no Lovable Cloud:

```sql
-- Substitua 'seu-email@exemplo.com' pelo email que você usou no cadastro
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role
FROM auth.users
WHERE email = 'seu-email@exemplo.com';
```

**Para executar:**
1. Abra o Lovable Cloud (botão no canto superior direito)
2. Vá em "SQL Editor"
3. Cole o comando acima (substituindo o email)
4. Execute

### 3. Dados de Exemplo

O sistema já vem com dados de exemplo:
- ✅ 5 Targets (Jovens Profissionais, Família Moderna, etc.)
- ✅ 5 Átomos Criativos (Urgência, Prova Social, CTA, etc.)
- ✅ Mappings CxC para cada target

## 🎨 Funcionalidades

### Assets Library
- **Upload de Assets**: Faça upload de imagens, vídeos ou PDFs
- **Análise IA Automática**: Cada asset é analisado automaticamente
  - Título descritivo gerado
  - Tags relevantes
  - Átomos criativos detectados
  - Resumo do conteúdo
- **Busca Inteligente**: Busque por nome ou tags

### Targets & Personas
- Gerencie até 5 targets (personas) do Converged
- Adicione dados demográficos, psicográficos e KPIs
- Visualize perfis completos de cada target

### Creative Atoms
- Biblioteca de componentes criativos
- 8 tipos: Hook, Social Proof, CTA, Brand Cue, etc.
- Associe atoms aos seus assets

### Connection Map
- Visualize o mapping Connection/Context/Content
- Veja recomendações por target
- Matriz visual de prioridades

## 🤖 IA Features

O sistema usa **Gemini 2.5 Flash** para:
- Auto-tagging de assets
- Detecção de átomos criativos
- Geração de resumos
- Sugestões de uso por canal

## 🔒 Controle de Acesso

**Roles:**
- **Admin**: Acesso total (upload, edição, criação)
- **User**: Apenas visualização e download

## 📊 Design System

**Cores:**
- Havas Red: #E60000 (HSL: 0 100% 45%)
- Background: Preto absoluto (#000000)
- Cards: Cinza escuro (#141414)
- Texto: Branco e cinza claro

**Fonte:** Inter (Google Fonts)

## 🛠 Tecnologias

- **Frontend**: React + TypeScript + Vite
- **UI**: Tailwind CSS + shadcn/ui
- **Backend**: Lovable Cloud (Supabase)
- **Storage**: Lovable Storage
- **IA**: Lovable AI (Gemini 2.5 Flash)

## 💡 Próximos Passos

1. Crie sua conta e torne-se admin
2. Faça upload de alguns assets para testar a IA
3. Explore as diferentes seções
4. Customize os targets conforme seu Converged
5. Comece a mapear seus assets!

---

**Suporte**: Para dúvidas, consulte a documentação do Lovable Cloud.
