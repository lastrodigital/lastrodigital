# Lastro Digital — Website

Website institucional e comercial da **Lastro Digital**, agência de design, branding, experiências digitais, desenvolvimento web e tecnologia.

Além de apresentar a agência, o site é uma vitrine da capacidade criativa e técnica do estúdio: uma experiência autoral, desenvolvida seção por seção a partir do Figma, com espaço planejado para animações, WebGL e experimentos gráficos.

---

## Stack

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack) |
| UI | React 19 |
| Linguagem | TypeScript (strict) |
| Estilo | Tailwind CSS 4 + CSS Modules (direção de arte) |
| Fontes | `next/font/google` (Sansation, self-hosted no build) |
| Smooth scroll | Lenis (carregado sob demanda; desligado em toque e `prefers-reduced-motion`) |
| Qualidade | ESLint (`eslint-config-next`), `tsc` |
| Versionamento | Git + GitHub |
| Publicação (futura) | Vercel |

**Integrações planejadas (ainda não instaladas):** Supabase (Database, Auth, Storage), painel administrativo/CMS próprio, GSAP + ScrollTrigger, Three.js, React Three Fiber, shadcn/ui (somente no painel).

---

## Pré-requisitos

- Node.js **≥ 20.9** (testado com 20.20)
- npm 10+
- Git

## Instalação

```bash
npm install
cp .env.example .env.local   # ajuste os valores
```

## Comandos

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento em http://localhost:3000 |
| `npm run build` | Build de produção |
| `npm run start` | Serve o build de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | Gera os tipos de rotas e roda `tsc --noEmit` |

O projeto usa apenas o servidor nativo do Next.js (não depende de MAMP, Apache ou PHP).

---

## Arquitetura

```text
public/
└── assets/
    ├── images/          # imagens e logo (ex.: hero-octopus.png)
    └── icons/           # ícones SVG exportados do Figma
    # videos/, textures/, models/, fonts/ → criar quando houver arquivos

src/
├── app/
│   ├── (lab)/lab/       # experimentos locais (404 em produção, salvo ENABLE_LAB=true)
│   │   └── fluid/       # /lab/fluid — simulação de fluidos + painel de controles
│   ├── (website)/       # site público (route group — não altera a URL)
│   │   ├── layout.tsx   # navbar + botão de WhatsApp + <main>
│   │   └── page.tsx     # Home
│   ├── layout.tsx       # root: <html>, fontes, metadata global
│   ├── globals.css      # Tailwind + design tokens
│   ├── robots.ts        # robots.txt gerado (bloqueia /admin e /api)
│   └── sitemap.ts
├── components/
│   ├── effects/
│   │   ├── fluid/       # FluidCanvas (client) + fluid-engine (WebGL) + shaders + config
│   │   └── ink/         # véu de tinta da saída do polvo (WebGL sob demanda, determinístico)
│   ├── layout/          # elementos globais (SiteHeader, WhatsAppButton, SmoothScroll)
│   └── sections/
│       ├── home-stage/  # palco da Home: fundo + vídeos do polvo + véu de tinta (scroll) — HomeStage, StageVisual, stage.videos.ts, stage.timing.ts
│       ├── hero/        # conteúdo da Hero
│       ├── about/       # conteúdo da seção Sobre
│       └── portfolio/   # "nosso trabalho" (cards provisórios)
└── config/
    └── site.ts          # configuração global (nome, URL, contato)
```

### Expansão prevista

As pastas abaixo **não existem ainda** — são criadas quando houver código real para elas:

```text
src/
├── app/
│   ├── (dashboard)/admin/   # painel administrativo (layout e auth próprios)
│   └── api/                 # route handlers
├── components/
│   ├── ui/                  # primitivos reutilizáveis do site
│   └── animations/          # wrappers de animação (GSAP, Lenis)
├── features/                # domínios: auth, cms, portfolio, services, articles, media, leads, seo
├── hooks/
├── lib/
│   └── supabase/            # clients server/browser
├── services/                # acesso a dados (consultas ao Supabase)
└── types/
```

### Princípios

- **Server Components por padrão.** Textos e estrutura são renderizados no servidor; interatividade fica isolada em Client Components pequenos (`"use client"`).
- **Visual separado do conteúdo.** Cada seção com visual experimental expõe uma camada de fundo própria (ex.: `HeroBackground`), que pode ser trocada por vídeo/WebGL sem tocar no layout.
- **Bibliotecas pesadas sob demanda.** Three.js/R3F/GSAP devem ser carregadas com `next/dynamic` apenas onde forem usadas, com fallback estático e respeito a `prefers-reduced-motion`.
- **Conteúdo editorial → CMS.** Textos hoje estão no código; quando o painel existir, serão lidos do Supabase via `services/`, preservando os componentes.

---

## Convenções

- Componentes em `PascalCase.tsx`, um componente principal por arquivo, exports nomeados.
- Páginas e layouts (`page.tsx`, `layout.tsx`) usam `export default`, como exige o Next.js.
- Import absoluto com `@/` (ex.: `@/components/layout/SiteHeader`).
- **Tailwind** para utilitários simples; **CSS Modules** para geometria e direção de arte vindas do Figma.
- Design tokens (cores, fonte) ficam em `src/app/globals.css` (`@theme`) e só mudam quando mudarem no Figma.
- Assets em `public/assets/<tipo>/` com nomes em `kebab-case` e descritivos.
- Commits no padrão [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `chore:`, `docs:`…).

## Mídia pesada e Git

- Imagens otimizadas para a web (até ~2 MB) podem ser versionadas.
- **Vídeos, texturas grandes e modelos 3D não devem ir direto para o Git.** Opções:
  - **Git LFS** (`git lfs track "*.mp4" "*.webm" "*.glb"`) — simples, mas o GitHub tem cota de armazenamento e banda;
  - **Supabase Storage / CDN** — recomendado para mídia final servida em produção.
- Originais brutos (masters de vídeo, arquivos de render) ficam em `assets-src/`, que é ignorada pelo Git.

---

## Laboratório de experimentos

Rotas em `src/app/(lab)/lab/*` servem para direção de arte local e **não são publicadas**:
em produção respondem 404, a menos que `ENABLE_LAB=true` seja definido.

- **`/lab/fluid`** — simulação de fluidos WebGL. Painel com todos os parâmetros, FPS,
  fundo de teste (escuro ou degradê da Hero), restaurar, copiar JSON e ocultar painel (tecla **H**).

### Ajustando o efeito de fluido do site

1. Ajuste os parâmetros em `/lab/fluid` e clique em **Copiar JSON**.
2. Cole o conteúdo em `src/components/effects/fluid/fluid.settings.json` (substituindo tudo) e salve.
3. O site passa a usar os novos valores (o `next dev` recarrega sozinho).

## Créditos de terceiros

- **WebGL-Fluid-Simulation** — Copyright (c) 2017 Pavel Dobryakov — MIT License.
  Solver adaptado em `src/components/effects/fluid/` (licença completa em
  `src/components/effects/fluid/LICENSE-WebGL-Fluid-Simulation`).

---

## Publicação (futura)

O projeto já é compatível com a Vercel sem configuração adicional:

1. Conectar o repositório GitHub na Vercel.
2. Definir as variáveis de ambiente de `.env.example` (ex.: `NEXT_PUBLIC_SITE_URL` com o domínio final).
3. Cada push em `main` gera um deploy de produção; branches geram previews.

> Nenhum deploy deve ser feito sem aprovação explícita.
