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
  - Baixar com `download_assets` por nó (o original, não o render) e conferir a proporção com o nó do Figma.
  - Fotos em JPEG (até 2400 de largura), mantendo o perfil de cor original do arquivo.
  - **Nunca alterar cores** (pixels, perfil de cor, filtros, saturação) de nenhum asset ou elemento sem pedido
    explícito do designer. Diferenças percebidas: apenas relatar, com explicação simples.
  - Imagem substituída ganha **nome novo** (ex.: `portfolio-kroma-cofre.jpg`): a mesma URL fica presa no cache do
    otimizador do Next e do navegador. Em dev, `.next/dev/cache/images` pode ser apagado.

## 2. Metodologia incremental

Uma seção por vez:

1. Seção desenhada no Figma → 2. análise via MCP do Figma → 3. implementação isolada → 4. teste local no navegador → 5. avaliação visual/funcional → 6. ajustes no Figma → 7. refinamento → 8. **aprovação** → 9. commit → 10. próxima seção.

- Não implementar várias seções/páginas de uma vez.
- **Componentes aprovados não devem ser alterados** sem pedido explícito. Se uma mudança em outra seção exigir tocar num componente aprovado, avisar antes.

### Status das seções

| Seção | Status |
| --- | --- |
| Hero (Home) | 100% da viewport; degradê do Figma + vídeo `back_polvo_04` (4K) em `mix-blend-mode: screen` acima do fluido; textos brancos escalando com a tela — **aprovada (estágio 1)**. Próximos: headline (posição/fonte) e menu no Figma; transição para a próxima seção |
| Palco da Home (Sprints 02–03) | `home-stage/`: degradê, véu e vídeos fixos (sticky). O usuário controla só o scroll; o scroll **dispara** as transições, que tocam sozinhas. Em cada seção o polvo fica em loop. Primeiro movimento de scroll → nado (2,5×, `swimPlaybackRate`) junto com a saída da headline da Hero (sobe, cresce e desfoca em sequência; `data-hero`). O Sobre rola normalmente; quando seu último elemento (parágrafo) chega quase ao topo (`inkTriggerTop`), dispara a tinta. "nosso trabalho" aparece com a tela no cinza #2B2D2E e o Sobre totalmente fora (`data-about`). Voltar o scroll reverte. Na volta de um case, o Next reaproveita a Home oculta e o efeito do palco roda de novo: o estado do React volta ao inicial na limpeza do efeito (senão o polvo ficava parado à esquerda), e chegando já no portfólio o palco vai direto ao cinza, sem esperar o vídeo da saída. Estados IDLE_RIGHT → SYNC_RIGHT → SWIM_LEFT → IDLE_LEFT → SYNC_LEFT → INK_EXIT (controlado pelo scroll) → PORTFOLIO (parâmetros em `stage.timing.ts`) — aguardando avaliação |
| Tinta Sobre → portfólio (Sprint 03/04) | `back_polvo_06` **controlado pelo scroll, quadro a quadro** (`inkScrubVh` telas de scroll a partir do gatilho; `--stage-ink-scrub` reserva o espaço) + véu de tinta WebGL determinístico em `effects/ink/` (máscara extraída do próprio vídeo, `inkTiming`). Termina no quadro 98 (o trecho final do clipe, que apaga para preto, foi descartado); nos quadros `finishRamp` a camada `.finish` (#2B2D2E, acima do vídeo) entra em fusão e a tinta se dilui no cinza do portfólio, sem passar por preto; no portfólio o véu é o mesmo cinza sólido, abaixo do fluido. Rastro do mouse reduzido sob a tinta via `--fluid-presence` — aguardando avaliação |
| Portfólio | `portfolio/` — Figma 392:11 (Cases) — rótulo "cases" (438:59, 16/20, maiúsculas, tracking 0.7em) + headline "O que criamos deixa o lastro do extraordinário acontecer." (368:26, 70/55, largura 948), centralizados, 116 acima do grid; grid modular de 3 colunas × 6 linhas com posição explícita por card no desktop (`placement`; sem vãos desde Marcello Campos, coluna 1, linhas 2–3) e automático no tablet (2) e mobile (1), PROVISÓRIOS; formatos em `portfolio.data.ts` (`cardFormats`: horizontal 1×1, vertical 1×2); 12 cases com nomes dos frames do Figma (todos com thumb própria; "Liga Brasileira" virou Montana Urbanismo no Figma); links no Còccolo & Piu, IPO Brasil e Amitiè Clinic; categorias PROVISÓRIAS; enquadramento por `crop` (ponto + zoom sobre cover); espaço uniforme 30.545 (o Figma varia de 12 a 44.4); 236 abaixo do grid (aprovado; o frame do Figma não foi estendido quando o grid desceu); "extraordinário" corrigido em relação ao Figma ("extraordiário") — aprovado; fundo #2B2D2E (Figma), pintado pelo véu do palco; rótulo + headline presos no centro (sticky) e liberados quando os cases chegam; entram em fade + subida leve (16u), a headline 150 ms depois do rótulo, quando a tela chega ao cinza com o Sobre fora (PROVISÓRIO) — aguardando avaliação |
| Interações dos cards (Sprint 04) | `effects/card-fx/` + `portfolio/PortfolioFx.tsx`. Camadas: item (grid) → `.reveal` (opacity/scale) → `.tilt` (transform) → `.surface` (imagem + canvas do ripple). Viewport Reveal (IntersectionObserver a ~20% da tela; nasce maior, transparente e desfocado; repete quando o grid sai inteiro da tela e o visitante volta; stagger por lote), 3D Tilt (rAF sob demanda, variação determinística por card), Water Ripple (ondas lentas + rastro que segue o cursor; um contexto WebGL compartilhado, fora do DOM, copiado para um canvas 2D só no card em interação; removido quando as ondas somem). Hover Tooltip (Figma 426:361, `portfolio/portfolio-tooltip.ts` + `PortfolioTooltip.module.css`): nome do case (`data-card-title`) em px fixos; **acompanha o rastro do cursor** (decidido; 16 px abaixo/à direita, vira perto das bordas, atraso leve via rAF) e abre/fecha com zoom (abre ~360 ms `--ease-out-soft`, fecha ~220 ms); com teclado aparece no ponto do Figma; distância, atraso e tempos PROVISÓRIOS. Tilt/ripple/tooltip só com cursor preciso; com reduced-motion tilt/ripple/reveal desligados e o tooltip sem zoom. Ajustes: `card-fx.settings.json`; painel de refinamento só em desenvolvimento com `?fx` na URL (H oculta) — aguardando avaliação |
| Sobre | `about/` — Figma 373:10 ("transformar" em ciano, linhas 01–03 com divisórias brancas 20%, parágrafo em ciano; sem box). Sobrepõe o fim da Hero (`--stage-about-align`). Trecho extra de scroll acima do conteúdo (`--about-lead`, 900u) com bolhas de ar em canvas 2D (`about/AboutBubbles.tsx`, ajustes no objeto `S`): nascem abaixo da tela, empuxo, zigue-zague, profundidade, empurradas pelo cursor; nunca cobrem o texto — PROVISÓRIO. Fallback estático: bolhas do Figma 387:95–100. Entrada maior + desfocada → nítida: título quando entra pela parte de baixo da tela (`aboutTitleEnterAt` 0.85, `data-about-title`); tópicos e parágrafo em sequência 2 s depois do título ou quando cada um chega a `aboutStepEnterAt` (o que vier primeiro, `data-about-step-state`); a tinta dispara com o parágrafo quase no topo — aguardando avaliação |
| Animações de entrada | Premissa: todo elemento entra com animação leve. Carregamento: `.intro-rise`/`.intro-fade` com a ordem em `--intro-*` (globals.css) — fundo → logo → headline → polvo → menu → indicador de scroll → WhatsApp. Ao rolar: `[data-reveal]`/`[data-reveal-group]` + `RevealObserver` (~30% da tela; reversível; também observa elementos que entram no DOM depois da troca de rota — MutationObserver no `<main>` —, senão o conteúdo da rota que chega em streaming na 1ª navegação ficava escondido). Sem JS ou com reduced-motion, tudo visível — aguardando avaliação |
| Smooth scroll | Lenis global em `components/layout/SmoothScroll.tsx` (lerp 0.085, sob demanda; desligado em toque e reduced-motion). Âncoras da mesma página (`#sobre`, `#contato`) tratadas ali (Lenis `anchors: false`): rolam até o alvo **sem criar entrada no histórico** — a entrada nativa "/#sobre" não é do router do Next e, ao voltar de um case por ela, a rota não trocava (fundo/box do case presos sobre a Home) — aguardando avaliação |
| Página de case | `/cases/[slug]` + `sections/case/` — Figma 416:26 (case-001, Còccolo & Piu) e 504:11 (case-002, IPO Brasil: 7 blocos inteiros, mesmo fundo do case-001, "Instituo" do Figma corrigido para "Instituto"; blocos de foto aceitam `color` = cor do quadro atrás de uma foto que não o cobre; arte vetorial de quadro inteiro, ex. paleta, usa o tipo `brand`; o cliente é uma lista de linhas) e 526:8 (case-003, Amitiè Clinic: 13 blocos — destaque = `portfolio-woman.jpg`, a mesma do card; 3 blocos de marca com a assinatura em SVG clara/escura + 1 com o símbolo; fotos; **bloco de vídeo** e notebook por último; mesmo fundo; espaço do parágrafo que falta no Figma corrigido; espaços irregulares entre os blocos de marca do Figma uniformizados em 12.185). **Bloco de vídeo** (`kind: "video"`, `CaseVideo.tsx`, único trecho cliente da página): quadro parado do Figma (532:50, recortado como foto) + play (532:60, centrado); clique → o vídeo toca no quadro (cover), com som e controles nativos, foco vai para o player; quadro parado e play saem em fade 400 ms; no fim, volta ao quadro parado; `preload="none"` (nada baixado antes do clique) — comportamento PROVISÓRIO (o Figma só tem o estado parado). Vídeos em `public/assets/videos/cases/` (VP9/Opus WebM + H.264/AAC MP4, 1080p); o original (`tomdevoz_amitie.mp4`, 290 MB) fica fora do Git. Rodapé igual em todas as páginas de case. Dados em `case.data.ts` (geometria em unidades do Figma; recortes das fotos = máscaras do Figma). Geometria escala pela largura útil (`cqw` do `.shell`, sem a barra de rolagem); margens laterais iguais (8); **textos do box com tamanho fixo do Figma** (páginas internas não escalam a tipografia), alinhados à esquerda do box. Fundo fixo (z 0) → fluido global → conteúdo (z 3) → blur progressivo do topo (z 10, `.topBlur`) → header. Coluna de imagens rola; box + navegação presos juntos (`.side`, `sticky`). Box (434:15, 428.979 de altura): topo **vazado** (furo 474.6 × 176.1 a 4.9/6.9 da borda, raio 8 — `.hole` pinta o branco ao redor com `box-shadow` recortado pelo `clip-path` do box), "Cliente" em branco no furo, **fechar (434:18) dentro do box** (volta pelo histórico), Projeto/Ano + parágrafo na parte sólida (64 acima da base), **ocupando toda a largura útil do box** (pedido do designer; o Figma tem 393.455): Projeto e parágrafo à esquerda, **Ano encostado na margem direita** com o texto alinhado à esquerda. Foto destaque do Còccolo **sem o selo** (retirado no Figma); o selo (`selo.svg`, 58.105 × 57.592) fica no canto superior esquerdo das duas fotos da 2ª linha (sacola 500:7, mesa 417:108). **Navegação (`CaseNav.tsx`, 434:45)** 41 abaixo do box, centrada, px fixos: uma bolinha por **linha** da coluna de imagens (`caseRows`: inteiro = 1 linha, duas metades = 1 linha; `data-case-row`); clique → rola até a linha ficar onde está a 1ª imagem (Lenis `scrollTo`, ease-in-out cúbico, 0.9–1.6 s pela distância; sem Lenis: smooth nativo; reduced-motion: instantâneo); ao rolar, ativa a linha mais próxima dessa posição (durante a rolagem por clique, travada no destino; roda/toque destravam). Anel ativo (#D9D9D9) = "metal líquido": 2 gotas em molas (frente k 200/ζ 0.7, trás k 65/ζ 0.9) + cápsula que afina entre elas, fundidas por filtro SVG gooey (blur 2.6 + limiar de alfa); filtro só em movimento; ao aparecer (inclusive quando o Next reaproveita a página oculta na volta), a bolinha é posicionada sem animação na linha da rolagem atual; espaçamento uniforme 29.399 (o Figma afasta 3.1 os vizinhos do ativo); navegação escondida abaixo de 1024 (PROVISÓRIO); molas e duração PROVISÓRIAS. Entradas: fundo, box (itens em sequência), navegação e 1º bloco no carregamento; demais blocos com `[data-reveal]` (+ leve zoom na foto). Header variante "case" (logo no tamanho da Home — decisão do designer, o Figma tem 119; CTA "Inicie um projeto" 157 × 48, raio 60 → WhatsApp; sem fechar) via `data-header-variant` + `:has()`. 13 blocos (até tipografia, 422:155). **Box + navegação presos até o topo do último bloco encontrar o topo do box** (decisão do designer): `.side` ocupa a linha do grid com `padding-bottom` = altura do último bloco + `--after-media` (`--last-block-h`), e o elemento sticky (`.sticky`) tem altura 0 → solta exatamente nesse ponto, qualquer que seja a altura do box. **Fundo**: base cinza #2B2D2E (o mesmo do portfólio da Home) + fundo do case (`.backdropArt`) entrando em fade + desfoque 28 px + scale 1.06 → nítido (2 s, `cubic-bezier(0.45, 0, 0.25, 1)`, 250 ms de atraso), inclusive na chegada pela transição (a cópia da Home se dissolve sobre o cinza); sem animação com reduced-motion. `--after-media` (96, PROVISÓRIO; o Figma tem 186) abaixo do último bloco começa **"+ cases"** (`MoreCases.tsx`, Figma 447:92), fora do `.shell` (degradê transparente → #2B2D2E nos primeiros 202.9 e de volta a transparente até o fim, em z 0 sob o fluido; conteúdo em z 3). Lista todos os cases de `portfolio.data.ts` (mesma fonte da Home) **menos o que está aberto**: título "+ cases" 70/55 fixo em x 129, a 202.909 do topo da seção (PROVISÓRIO; o Figma tem 358.955 — distância reduzida a pedido do designer); linhas de 78 px (fixas) com divisórias brancas **8%** de largura total; nomes **27/40** fixos em x 185.115. Hover (cursor preciso) ou foco por teclado: faixa branca de 79 (cobre a divisória de cima, fade 260 ms), nome em #39354C (mesmo tamanho); **seta** (452:364, `arrow-case.svg`, preta, 14.4 × 12 em x 895, 32.4 abaixo da linha) entra da esquerda para a direita (−14 px → 0, 650 ms `--ease-out-soft`, 120 ms depois da faixa; sai em 220 ms); thumbnail da Home (366 × 507.992, raio 10, x 933, **base 166 abaixo da linha de baixo da faixa**, ancorada à linha em hover — aprovado) entra por tamanho (scale 0.82 → 1 em 700 ms `--ease-out-soft`, foto 1.12 → 1 em 900 ms; sai em 300 ms). Enquadramento (aprovado): verticais usam o próprio `crop`; horizontais, o mesmo ponto sem zoom (`verticalCrop`). Linhas sem página não são links (a seta aparece mesmo assim). Entrada: título e linhas com `[data-reveal]` (60 ms entre linhas). Depois: **rodapé** (`layout/SiteFooter.tsx`, Figma 455:378 + 453:93) — marca d'água "LASTRO" (branco 3%, SVG 1440 × 240, 39.07 abaixo da seção, sobre o fundo da página, z 0) e footer #252E37 (z 0) com conteúdo em z 3: headline 40/100% ("lastro digital" em Bold; "ideias" sem acento — grafia atual, o Figma tem "idéias"), logo do header em 185.287 (a logo menor fica só no rodapé), "Siga nosso lastro" Bold 18 + ícones 43 (Instagram/YouTube/LinkedIn em `icons/social/`, sem link — PROVISÓRIO), linha #3A566D, © e "Política de privacidade | Cookies" 13/18 (sem link — PROVISÓRIO); geometria escala, textos fixos; entradas com `[data-reveal]`. Tablet/mobile PROVISÓRIOS — aguardando avaliação |
| Transições entre páginas | `components/animations/page-transition/` — Shared Element + Seamless Page Transition (FLIP manual, sem dependências). Contrato por atributos (`data-pt-key` = URL do destino, `data-pt-image`, `data-pt-clip`, `data-pt-transform`, `data-pt-surface`, `data-pt-backdrop`, `data-pt-after`); `TransitionLink` / `TransitionBackLink`; camadas em `PageTransitions` (layout, depois do `<main>`). Navega na hora: cópia estática da página anterior sai (fade + desfoque) abaixo do fluido enquanto a nova monta e a imagem voa (rAF, destino medido a cada quadro). **Fundo Home → case:** a cópia não leva `<canvas>`/`<video>`, e o cinza do portfólio é pintado pelo véu WebGL; por isso o degradê e o véu do palco têm `data-pt-backdrop` e são descartados da cópia quando a origem declara `data-pt-surface` (#2B2D2E) — senão o degradê azul da Hero aparecia no clique. Sequência: cinza da Home → a cópia se dissolve sobre o cinza-base do case → o fundo do case entra (fade 2 s), sem voltar ao cinza. Ida pelo clique e volta/avanço pelo histórico (Navigation API `navigate`; `popstate` como reserva), scroll restaurado com o Lenis. Parâmetros em `page-transition.config.ts` (1100 ms, cubic-bezier(0.76, 0, 0.24, 1)). Rede de segurança: se a rota não trocar em `maxArrive` (5 s), a cópia sai e a transição é desfeita. Desligado com reduced-motion — aguardando avaliação |
| Favicon | Polvo da Lastro (Figma 523:369, 150 × 150): `src/app/icon.svg` (navegadores modernos), `favicon.ico` (16/32/48, rasterizado do SVG) e `apple-icon.png` (180) — convenções de arquivo do App Router |
| Experimento 01 — Fluid | Integrado como camada global do site (`(website)/layout.tsx`) — **aprovado** |

## 3. Arquitetura

- Next.js 16 (App Router) + React 19 + TypeScript strict + Tailwind CSS 4 + CSS Modules.
- `src/app/(website)/` → site público. Futuro: `src/app/(dashboard)/admin/` e `src/app/api/`.
- `src/components/layout/` → elementos globais; `src/components/sections/<secao>/` → seções;
  `src/components/animations/` → animações de navegação (transições entre páginas).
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

## 11. Continuidade (obrigatório)

Ao concluir **cada etapa** do desenvolvimento, atualizar este arquivo antes de encerrar: status da seção (tabela do §2),
decisões de arquitetura, comportamentos de animação (gatilhos, durações, curvas, estados), regras de design,
funcionalidades implementadas, pendências e restrições. O objetivo é que uma sessão nova ou após compactação de
contexto continue o trabalho só com este arquivo. Registrar fatos e decisões, não o histórico de tentativas.

## 12. Pendências e decisões em aberto

- **Hover Tooltip (portfólio):** distância do cursor, atraso e tempos de abertura/fechamento ainda PROVISÓRIOS.
- **Rodapé:** links das redes sociais e páginas de privacidade/cookies não definidos (sem link); rodapé só nas páginas de case (Home sem rodapé no Figma).
- **Página de case — "+ cases":** só Còccolo & Piu, IPO Brasil e Amitiè Clinic têm página — as demais linhas ainda não são links. Distância entre o case e "+ cases" (`--after-media` 96 + título a 202.909) PROVISÓRIA.
- **Página de case — navegação:** velocidade das molas da gota e duração da rolagem PROVISÓRIAS; sem navegação no tablet/mobile; o CTA continua indo para o WhatsApp (destino não definido no Figma).
- **Portfólio:** thumb do Marcello Campos tem só 490 × 699 no Figma (pode ficar suave em telas de alta densidade); thumb do Montana Urbanismo tem só 1256 × 837 no Figma (idem); categorias genéricas;
  só Còccolo & Piu, IPO Brasil e Amitiè Clinic têm página (os demais cards não são links).
- **Case Amitiè:** comportamento do vídeo (clique → toca no quadro com controles nativos) PROVISÓRIO; foto do notebook (`site.jpg`) tem só 1672 de largura no Figma (pode ficar suave em telas de alta densidade).
- **Mobile/tablet:** sem layout no Figma — tudo PROVISÓRIO até o designer avisar.
- **Aprovação pendente:** seções "aguardando avaliação" na tabela do §2. Página de case, transições entre páginas, tooltip e grid de cases já estão commitados (ainda aguardando avaliação).
