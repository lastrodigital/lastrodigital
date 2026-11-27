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
| Hero (Home) | 100% da viewport; degradê do Figma + vídeo `back_polvo_04` (4K) em `mix-blend-mode: screen` acima do fluido; textos brancos escalando com a tela — **aprovada (estágio 1)**. Próximos: headline (posição/fonte) e menu no Figma; transição para a próxima seção |
| Palco Hero → Sobre (Sprint 02) | `home-stage/`: degradê e vídeos fixos (sticky), nado `polvo_movimento_01` sincronizado ao scroll, estados IDLE_RIGHT → SYNC_RIGHT → SWIM_LEFT → IDLE_LEFT (parâmetros em `home-stage/stage.timing.ts`) (loop da esquerda ainda não fornecido: último quadro congelado) — aguardando avaliação |
| Sobre | `about/` — Figma 353:286 — aguardando avaliação |
| Experimento 01 — Fluid | Integrado como camada global do site (`(website)/layout.tsx`) — **aprovado** |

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
- Experimentos ficam isolados em `src/components/effects/` e são avaliados em rotas `src/app/(lab)/lab/*`.
- O grupo `(lab)` responde 404 em produção, salvo `ENABLE_LAB=true`. Nunca habilitar em produção sem autorização.

### Fluid (`src/components/effects/fluid/`)

- Solver adaptado de WebGL-Fluid-Simulation (Pavel Dobryakov, **MIT**). Manter o cabeçalho de copyright nos arquivos e o arquivo `LICENSE-WebGL-Fluid-Simulation`.
- Referência estética: pcmp.jp (mesmo solver; visual = tonalidade única, alfa = densidade × shading, halo).
- `FluidCanvas` é client-only (`next/dynamic`, `ssr: false`), **uma instância global**, `pointer-events: none`, canvas transparente.
- Desativado em toque, `prefers-reduced-motion`, hardware fraco e sem suporte a WebGL (o background permanece).
- **Ajustes do efeito: `src/components/effects/fluid/fluid.settings.json`.** É o JSON copiado do `/lab/fluid`
  ("Copiar JSON"); é aplicado sobre os valores-base de `fluid.config.ts` (chaves inválidas são ignoradas).
- Camadas globais via `--z-*` em `globals.css` (sempre com fallback no `var()`):
  fundos das seções → visuais (0) → fluido (1) → sobreposições em blend, ex. vídeo da Hero (2) → conteúdo (3) → navbar/WhatsApp (20).
  Header (logo + menu) e WhatsApp são fixos na viewport. Cada seção declara `data-header-theme="dark" | "light"`
  (fundo escuro → logo clara; fundo claro → logo escura); o header troca a logo sozinho (`HeaderThemeSync`).
  Na Home, fundo e vídeo ficam no palco (`src/components/sections/home-stage/`); as seções (Hero, Sobre) só têm conteúdo.
  Vídeos do polvo e o loop futuro da esquerda: `home-stage/stage.videos.ts`.
  Seções não podem criar stacking context próprio (`isolation`, `z-index` no container) — o fluido não passaria entre fundo e conteúdo.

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
