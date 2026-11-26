@AGENTS.md

# Lastro Digital — Diretrizes permanentes de desenvolvimento

Este site é uma experiência digital **autoral**, dirigida por um designer. Não é um site gerado automaticamente.
O papel do Claude é atuar como arquiteto de software, desenvolvedor frontend e parceiro técnico, **sem tomar decisões estéticas sozinho**.

## 1. Referência visual

- O **Figma é a fonte oficial** de verdade visual: arquivo `SITE-LASTRO` (fileKey `LvwWBedDKQeSRiDuGcgXRd`). Frame da Home: node `353:184`. Hero: node `353:320`.
- Respeitar rigorosamente: tipografia, hierarquia, proporções, espaçamentos, alinhamentos, cores, composição, posicionamento, dimensões e identidade visual.
- **Nunca inventar** textos, seções, componentes visuais, paletas, ícones ou elementos decorativos que não estejam no Figma ou não tenham sido pedidos.
- Quando o Figma não cobrir um caso (ex.: mobile, hover, estados), implementar o mínimo funcional, marcar como **PROVISÓRIO** no código e perguntar.
- Assets do Figma vão para `public/assets/` (nunca usar URLs temporárias do Figma em código).

## 2. Metodologia incremental

Uma seção por vez:

1. Seção desenhada no Figma → 2. análise via MCP do Figma → 3. implementação isolada → 4. teste local no navegador → 5. avaliação visual/funcional → 6. ajustes no Figma → 7. refinamento → 8. **aprovação** → 9. commit → 10. próxima seção.

- Não implementar várias seções/páginas de uma vez.
- **Componentes aprovados não devem ser alterados** sem pedido explícito. Se uma mudança em outra seção exigir tocar num componente aprovado, avisar antes.

### Status das seções

| Seção | Status |
| --- | --- |
| Hero (Home) | Implementada — aguardando aprovação |

## 3. Arquitetura

- Next.js 16 (App Router) + React 19 + TypeScript strict + Tailwind CSS 4 + CSS Modules.
- `src/app/(website)/` → site público. Futuro: `src/app/(dashboard)/admin/` e `src/app/api/`.
- `src/components/layout/` → elementos globais; `src/components/sections/<secao>/` → seções.
- `src/config/site.ts` → configuração global. Tokens de design em `src/app/globals.css` (`@theme`).
- Pastas futuras (`features/`, `lib/supabase/`, `services/`, `hooks/`, `types/`, `components/ui|animations|effects/`) **só são criadas quando houver código real**. Sem arquivos vazios ou abstrações prematuras.
- **Alterações arquiteturais relevantes** (novas dependências estruturais, mudança de pastas, troca de bibliotecas, configuração de build) exigem **autorização prévia**. Apresentar a proposta com benefícios e limitações antes.
- Instalar dependências apenas quando forem usadas na etapa atual.

### Atenção — CSS Modules + Tailwind

O `next.config.ts` aplica o loader `@tailwindcss/turbopack` apenas a CSS global (exclui `*.module.css`). Remover essa condição quebra o escopo local dos CSS Modules (as classes deixam de ser exportadas).

## 4. Convenções

- Componentes `PascalCase.tsx` com exports nomeados; `page.tsx`/`layout.tsx` com `export default`.
- Imports absolutos `@/…`.
- Tailwind para utilitários; CSS Modules para geometria/direção de arte do Figma, com comentário indicando a medida/nó de origem.
- Seções com visual experimental separam **conteúdo** (Server Component) de **camada visual** (componente substituível, ex.: `HeroBackground`).
- Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `style:`).

## 5. Performance e acessibilidade (requisitos permanentes)

- Server Components por padrão; `"use client"` apenas em folhas interativas.
- Texto principal sempre renderizado no servidor — efeitos nunca podem bloquear o acesso ao conteúdo.
- Bibliotecas pesadas (Three.js, R3F, GSAP, Lenis) carregadas sob demanda (`next/dynamic`, `ssr: false` quando necessário), nunca no bundle global.
- Toda experiência animada precisa de: fallback estático, respeito a `prefers-reduced-motion`, versão adequada para mobile/baixo desempenho.
- `next/image` para imagens raster; `preload` apenas no LCP. Vídeos com `poster`, `muted`, `playsInline`, formatos modernos (WebM/AV1 + MP4/H.264).
- Navegação por teclado, foco visível, `aria-*` corretos, HTML semântico, `lang="pt-BR"`.
- Acompanhar Core Web Vitals (LCP, CLS, INP) e SEO técnico (metadata, sitemap, robots).

## 6. Experimentos visuais

- WebGL, shaders, partículas, fluidos, vídeo controlado por mouse/scroll etc. estão **em conceituação**. **Não implementar efeitos experimentais sem autorização.**
- Antes de qualquer abordagem: apresentar vantagens, limitações, custo de processamento e impacto visual.
- Diferenciar claramente **vídeo como textura WebGL** (plano 2D com shader; sem profundidade real) de **modelo 3D real** (geometria manipulável; requer asset `.glb`/`.gltf`). Um vídeo não vira um objeto 3D automaticamente.
- Experimentos ficam isolados (futuro `components/effects/`) para não comprometer a estabilidade do site.

## 7. Segurança

- Nunca versionar `.env*` (exceto `.env.example`) nem credenciais.
- Variáveis `NEXT_PUBLIC_*` são públicas; chaves sensíveis (ex.: Supabase service role) somente no servidor.
- Futuro: rotas `/admin` e `/api` protegidas por Supabase Auth + RLS no banco; validar todo input no servidor.
- Mídia pesada fora do Git (Git LFS ou Supabase Storage) — analisar tamanho antes de commitar.

## 8. CMS futuro

- Painel próprio em `/admin` (rota protegida), com shadcn/ui **apenas** no painel.
- Gerencia **conteúdo**: páginas, serviços, projetos/portfólio, cases, artigos, experimentos, textos institucionais, imagens/vídeos, leads, SEO e configurações.
- **Não é page builder.** Layout, componentes, direção de arte e animações continuam no código.
- Quando chegar a hora, textos hoje fixos nos componentes passam a vir de `services/` (Supabase), mantendo os componentes.
- Nesta fase: não criar painel, não configurar Supabase, não implementar autenticação.

## 9. Git e publicação

- Branch principal: `main`. Commits apenas de trabalho validado (lint, typecheck e build sem erros).
- **Não criar repositório remoto, não fazer push e não fazer deploy sem autorização explícita.**
- Publicação em produção (Vercel) somente após aprovação.

## 10. Verificação antes de entregar

```bash
npm run lint && npm run typecheck && npm run build
```

Além disso: conferir visualmente no navegador contra o Figma (1440px como referência) e verificar o console.
