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
| Palco da Home (Sprints 02–03) | `home-stage/`: degradê, véu e vídeos fixos (sticky). O usuário controla só o scroll; o scroll **dispara** as transições, que tocam sozinhas. Em cada seção o polvo fica em loop. Primeiro movimento de scroll → nado (2,5×, `swimPlaybackRate`) junto com a saída da headline da Hero (sobe, cresce e desfoca em sequência; `data-hero`). O Sobre rola normalmente; quando seu último elemento (parágrafo) chega quase ao topo (`inkTriggerTop`), dispara a tinta. "nosso trabalho" aparece com a tela no cinza #2B2D2E e o Sobre totalmente fora (`data-about`). Voltar o scroll reverte. Estados IDLE_RIGHT → SYNC_RIGHT → SWIM_LEFT → IDLE_LEFT → SYNC_LEFT → INK_EXIT (controlado pelo scroll) → PORTFOLIO (parâmetros em `stage.timing.ts`) — aguardando avaliação |
| Tinta Sobre → portfólio (Sprint 03/04) | `back_polvo_06` **controlado pelo scroll, quadro a quadro** (`inkScrubVh` telas de scroll a partir do gatilho; `--stage-ink-scrub` reserva o espaço) + véu de tinta WebGL determinístico em `effects/ink/` (máscara extraída do próprio vídeo, `inkTiming`). Termina no quadro 98 (o trecho final do clipe, que apaga para preto, foi descartado); nos quadros `finishRamp` a camada `.finish` (#2B2D2E, acima do vídeo) entra em fusão e a tinta se dilui no cinza do portfólio, sem passar por preto; no portfólio o véu é o mesmo cinza sólido, abaixo do fluido. Rastro do mouse reduzido sob a tinta via `--fluid-presence` — aguardando avaliação |
| Portfólio | `portfolio/` — Figma 392:11 (Cases) — headline centralizada (368:26); grid modular de 3 colunas (2 no tablet e 1 no mobile, PROVISÓRIOS); formatos em `portfolio.data.ts` (`cardFormats`: horizontal 1×1, vertical 1×2); 9 cases com as thumbs do Figma; títulos/slugs **PROVISÓRIOS**, sem links (`href: null`); enquadramento por `crop` (ponto + zoom sobre cover); espaço uniforme 30.545 (o Figma tem 44.4 entre os blocos); fundo #2B2D2E (Figma), pintado pelo véu do palco; headline presa no centro e liberada quando os cases chegam (PROVISÓRIO) — aguardando avaliação |
| Interações dos cards (Sprint 04) | `effects/card-fx/` + `portfolio/PortfolioFx.tsx`. Camadas: item (grid) → `.reveal` (opacity/scale) → `.tilt` (transform) → `.surface` (imagem + canvas do ripple). Viewport Reveal (IntersectionObserver a ~20% da tela; nasce maior, transparente e desfocado; repete quando o grid sai inteiro da tela e o visitante volta; stagger por lote), 3D Tilt (rAF sob demanda, variação determinística por card), Water Ripple (ondas lentas + rastro que segue o cursor; um contexto WebGL compartilhado, fora do DOM, copiado para um canvas 2D só no card em interação; removido quando as ondas somem). Tilt/ripple só com cursor preciso; tudo desligado com reduced-motion. Ajustes: `card-fx.settings.json`; painel de refinamento só em desenvolvimento com `?fx` na URL (H oculta) — aguardando avaliação |
| Sobre | `about/` — Figma 373:10 ("transformar" em ciano, linhas 01–03 com divisórias brancas 20%, parágrafo em ciano; sem box). Sobrepõe o fim da Hero (`--stage-about-align`). Trecho extra de scroll acima do conteúdo (`--about-lead`, 900u) com bolhas de ar em canvas 2D (`about/AboutBubbles.tsx`, ajustes no objeto `S`): nascem abaixo da tela, empuxo, zigue-zague, profundidade, empurradas pelo cursor; nunca cobrem o texto — PROVISÓRIO. Fallback estático: bolhas do Figma 387:95–100. Entrada maior + desfocada → nítida: título quando entra pela parte de baixo da tela (`aboutTitleEnterAt` 0.85, `data-about-title`); tópicos e parágrafo em sequência 2 s depois do título ou quando cada um chega a `aboutStepEnterAt` (o que vier primeiro, `data-about-step-state`); a tinta dispara com o parágrafo quase no topo — aguardando avaliação |
| Animações de entrada | Premissa: todo elemento entra com animação leve. Carregamento: `.intro-rise`/`.intro-fade` com a ordem em `--intro-*` (globals.css) — fundo → logo → headline → polvo → menu → indicador de scroll → WhatsApp. Ao rolar: `[data-reveal]`/`[data-reveal-group]` + `RevealObserver` (~30% da tela; reversível). Sem JS ou com reduced-motion, tudo visível — aguardando avaliação |
| Smooth scroll | Lenis global em `components/layout/SmoothScroll.tsx` (lerp 0.085, sob demanda; desligado em toque e reduced-motion) — aguardando avaliação |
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
  Vídeos do polvo (loops, nado e saída com tinta) e fases de conexão: `home-stage/stage.videos.ts`.
  Véu de tinta (z 0, acima do degradê, abaixo do fluido): torna escura a tinta do vídeo, que o Screen apagaria.
  O portfólio fica dentro do palco e não pode ser posicionado: seu fundo preto fica sob as camadas fixas.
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
