import type { CSSProperties } from "react";
import Image from "next/image";
import {
  caseHref,
  caseRows,
  photoSizes,
  type CaseBlock,
  type CaseStudy as CaseStudyData,
  type FigmaRect,
} from "./case.data";
import { TransitionBackLink } from "@/components/animations/page-transition/TransitionLink";
import { CaseNav } from "./CaseNav";
import { CaseLoopVideo } from "./CaseLoopVideo";
import { CaseVideo } from "./CaseVideo";
import { MoreCases } from "./MoreCases";
import { ContactCall } from "./ContactCall";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { TopBlur } from "@/components/layout/TopBlur";
import styles from "./CaseStudy.module.css";

/** retângulo do Figma → posição em % do quadro (escala com o quadro, sem layout shift) */
function rectStyle(
  rect: FigmaRect,
  box: { width: number; height: number },
): CSSProperties {
  return {
    left: `${(rect.x / box.width) * 100}%`,
    top: `${(rect.y / box.height) * 100}%`,
    width: `${(rect.width / box.width) * 100}%`,
    height: `${(rect.height / box.height) * 100}%`,
  };
}

/** entrada no carregamento (globals.css), com atraso próprio */
const introDelay = (delay: string) =>
  ({ "--intro-delay": delay }) as CSSProperties;

/**
 * Página interna de case — Figma: case-001 (416:26), case-002 (504:11), case-003 (526:8),
 * case-004 (533:9). Server Component (só os blocos de vídeo, CaseVideo e CaseLoopVideo, são
 * clientes).
 *
 * Camadas (ver --z-* em globals.css):
 *   fundo fixo (z 0, não acompanha o scroll) → fluido global (z 1) → conteúdo (z 3) →
 *   blur do topo (z 10) → header (z 20).
 * Coluna esquerda (imagens) rola; o box de informações e a navegação (direita) ficam presos
 * (sticky). A navegação leva cada linha de imagens até a posição da primeira (CaseNav).
 * O fundo fica fora do .shell (que é um container e cria stacking context), para o fluido
 * passar entre ele e o conteúdo.
 *
 * Entradas: fundo, box e primeiro bloco no carregamento (.intro-*); os demais blocos ao
 * entrar na tela ([data-reveal] + RevealObserver).
 *
 * O box e a navegação ficam presos até o topo do último bloco de imagens chegar ao topo do
 * box; a partir daí rolam junto com a página (ver .side no CSS). Depois do grid: "+ cases"
 * (MoreCases, 447:92), a chamada de contato (ContactCall, 452:366 + 533:158) e o rodapé
 * (SiteFooter).
 *
 * Case com link externo (`study.link`, ex.: case-004): CTA "visite o site" (539:192) abaixo do
 * parágrafo, abrindo o site numa nova aba.
 *
 * Fundo: base cinza (#2B2D2E, o mesmo do portfólio da Home) com o degradê/imagem do case
 * entrando por cima em fade + desfoque — inclusive na chegada pela transição de página, para
 * a passagem do cinza da Home para o fundo do case ser suave.
 */
export function CaseStudy({ study }: { study: CaseStudyData }) {
  const rows = caseRows(study.blocks);
  const rowCount = rows.length ? rows[rows.length - 1] + 1 : 0;
  /** altura do último bloco (unidades do Figma = largura da coluna escalada) */
  const lastBlockHeight = study.blocks.at(-1)?.frame.height ?? 0;

  return (
    <article
      className={styles.page}
      data-header-theme="dark"
      data-header-variant="case"
    >
      {/* background (416:27) — fixo na viewport */}
      <div className={styles.backdrop} aria-hidden="true">
        <div className={styles.backdropArt}>
          <Image
            src={study.background.src}
            alt=""
            fill
            sizes="100vw"
            loading="eager"
            className={styles.backdropImage}
          />
        </div>
      </div>

      {/* blur do topo: o conteúdo que sai da tela passa desfocado sob a logo */}
      <TopBlur />

      <div className={styles.shell}>
        <div className={styles.layout}>
          <h1 className="sr-only">{study.title}</h1>

          {/* box de informações + navegação: presos juntos (sticky) até o último bloco */}
          <div
            className={styles.side}
            style={{ "--last-block-h": lastBlockHeight } as CSSProperties}
          >
            <div className={styles.sticky}>
              <div className={styles.stack}>
                {/* Subtract (434:15) — box com o topo vazado (Rectangle 58 − Rectangle 60) */}
                <aside
                  className={`${styles.info} intro-rise`}
                  style={introDelay("var(--intro-heading)")}
                  aria-label="Sobre o projeto"
                >
                  <span className={styles.hole} aria-hidden="true" />

                  {/* parte vazada: cliente (texto branco) + fechar (434:18) */}
                  <dl
                    className={`${styles.head} intro-rise`}
                    style={introDelay("calc(var(--intro-heading) + 200ms)")}
                  >
                    <div className={styles.fact}>
                      <dt className={`${styles.label} ${styles.onHole}`}>
                        Cliente
                      </dt>
                      <dd className={`${styles.value} ${styles.onHole}`}>
                        {study.client.map((line) => (
                          <span key={line} className={styles.line}>
                            {line}
                          </span>
                        ))}
                      </dd>
                    </div>
                  </dl>
                  <TransitionBackLink
                    href="/"
                    aria-label="Fechar case e voltar"
                    className={`${styles.close} intro-rise`}
                    style={introDelay("calc(var(--intro-heading) + 260ms)")}
                  >
                    <span className={styles.closeIcon}>
                      <Image
                        src="/assets/icons/close.svg"
                        alt=""
                        width={17.4541}
                        height={17.454}
                        unoptimized
                      />
                    </span>
                  </TransitionBackLink>

                  <div className={`${styles.body} ${study.link ? styles.bodyWithLink : ""}`}>
                    <dl
                      className="intro-rise"
                      style={introDelay("calc(var(--intro-heading) + 320ms)")}
                    >
                      <div className={styles.row}>
                        <div className={styles.fact}>
                          <dt className={styles.label}>Projeto</dt>
                          <dd className={styles.value}>{study.project}</dd>
                        </div>
                        {/* Line 15 (416:109) — tracejada, vertical */}
                        <span className={styles.divider} aria-hidden="true">
                          <Image
                            src="/assets/images/cases/coccolo-e-piu/divider.svg"
                            alt=""
                            width={40}
                            height={1}
                            unoptimized
                            style={{ height: "1px" }}
                          />
                        </span>
                        <div className={`${styles.fact} ${styles.year}`}>
                          <dt className={styles.label}>Ano</dt>
                          <dd className={styles.value}>{study.year}</dd>
                        </div>
                      </div>
                    </dl>
                    <p
                      className={`${styles.description} intro-rise`}
                      style={introDelay("calc(var(--intro-heading) + 440ms)")}
                    >
                      {study.description}
                    </p>
                    {study.link ? (
                      // cta-visite o site (539:192) / _hover (539:193)
                      <a
                        href={study.link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${styles.siteLink} intro-rise`}
                        style={introDelay("calc(var(--intro-heading) + 500ms)")}
                      >
                        <span className={styles.siteLinkIcon} aria-hidden="true">
                          <Image src="/assets/icons/external-link.svg" alt="" width={16} height={16} unoptimized />
                          <Image
                            src="/assets/icons/external-link-hover.svg"
                            alt=""
                            width={16}
                            height={16}
                            unoptimized
                            className={styles.siteLinkIconHover}
                          />
                        </span>
                        {study.link.label}
                        <span className="sr-only"> (abre em nova aba)</span>
                      </a>
                    ) : null}
                  </div>
                </aside>

                <div
                  className={`${styles.navSlot} intro-rise`}
                  style={introDelay("calc(var(--intro-heading) + 560ms)")}
                >
                  <CaseNav rows={rowCount} />
                </div>
              </div>
            </div>
          </div>

          <ul className={styles.media} aria-label="Imagens do projeto">
            {study.blocks.map((block, index) => (
              <CaseBlockItem
                key={block.id}
                block={block}
                first={index === 0}
                row={rows[index] !== rows[index - 1] ? rows[index] : undefined}
                sharedKey={index === 0 ? caseHref(study.slug) : undefined}
              />
            ))}
          </ul>
        </div>
      </div>

      <MoreCases currentHref={caseHref(study.slug)} />
      <ContactCall />
      <SiteFooter />
    </article>
  );
}

/**
 * Bloco da coluna de imagens. O primeiro é o elemento compartilhado com o card do portfólio
 * (`data-pt-key` = URL do case): na transição, a thumbnail pousa exatamente aqui.
 */
function CaseBlockItem({
  block,
  first,
  row,
  sharedKey,
}: {
  block: CaseBlock;
  first: boolean;
  /** índice da linha, só no primeiro bloco de cada linha (alvo da navegação) */
  row?: number;
  sharedKey?: string;
}) {
  const { frame } = block;
  const itemStyle = {
    "--frame-ratio": `${frame.width} / ${frame.height}`,
  } as CSSProperties;
  const spanClass = block.span === "full" ? styles.full : styles.half;

  // o primeiro bloco já está na tela: entra no carregamento, sem esperar a hidratação
  const frameProps = first
    ? {
        className: `${styles.frame} intro-rise`,
        style: introDelay("calc(var(--intro-heading) + 150ms)"),
      }
    : { className: styles.frame, "data-reveal": "" };

  if (block.kind === "brand") {
    return (
      <li
        className={`${styles.item} ${spanClass}`}
        style={itemStyle}
        data-reveal-group={first ? undefined : ""}
        data-case-row={row}
      >
        <div
          {...frameProps}
          style={{ ...frameProps.style, backgroundColor: block.color }}
        >
          <div
            className={styles.logo}
            style={
              {
                ...rectStyle(block.logo, frame),
                "--reveal-delay": "250ms",
                "--reveal-y": "16px",
              } as CSSProperties
            }
            role="img"
            aria-label={block.label}
            data-reveal=""
          >
            {block.parts.map((part) => (
              <Image
                key={part.src}
                src={part.src}
                alt=""
                width={part.rect.width}
                height={part.rect.height}
                unoptimized
                className={styles.logoPart}
                style={rectStyle(part.rect, block.logo)}
              />
            ))}
          </div>
        </div>
      </li>
    );
  }

  if (block.kind === "loop") {
    return (
      <li
        className={`${styles.item} ${spanClass}`}
        style={itemStyle}
        data-reveal-group={first ? undefined : ""}
        data-case-row={row}
      >
        <div {...frameProps}>
          <CaseLoopVideo block={block} playStyle={rectStyle(block.play.rect, frame)} />
        </div>
      </li>
    );
  }

  if (block.kind === "video") {
    return (
      <li
        className={`${styles.item} ${spanClass}`}
        style={itemStyle}
        data-reveal-group={first ? undefined : ""}
        data-case-row={row}
      >
        <div {...frameProps}>
          <CaseVideo
            block={block}
            posterStyle={rectStyle(block.poster.image, frame)}
            playStyle={rectStyle(block.play.rect, frame)}
          />
        </div>
      </li>
    );
  }

  return (
    <li
      className={`${styles.item} ${spanClass}`}
      style={itemStyle}
      data-reveal-group={first ? undefined : ""}
      data-case-row={row}
      data-pt-key={sharedKey}
    >
      <div
        {...frameProps}
        style={{ ...frameProps.style, backgroundColor: block.color }}
        data-pt-clip
      >
        <div
          className={styles.photo}
          style={rectStyle(block.image, frame)}
          data-pt-image
        >
          <Image
            src={block.src}
            alt={block.alt}
            fill
            sizes={photoSizes(block)}
            preload={first}
            className={styles.photoImage}
          />
        </div>
        {block.overlay ? (
          <Image
            src={block.overlay.src}
            alt=""
            width={block.overlay.rect.width}
            height={block.overlay.rect.height}
            unoptimized
            loading="eager"
            className={styles.overlay}
            style={rectStyle(block.overlay.rect, frame)}
            data-pt-after
          />
        ) : null}
      </div>
    </li>
  );
}
