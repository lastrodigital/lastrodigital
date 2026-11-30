import type { CSSProperties } from "react";
import { AboutBubbles } from "./AboutBubbles";
import styles from "./About.module.css";

/**
 * Sobre — Figma: frame "Sobre" (373:10), textos 373:77, 373:87, 373:78 e 373:79;
 * divisórias 373:90–93.
 *
 * Server Component: só o texto. O fundo (degradê) e o polvo vêm do palco da Home
 * (HomeStage) — os elementos de fundo do frame não são recriados aqui.
 * A seção sobrepõe o fim da Hero e rola normalmente. Quando o parágrafo (último elemento)
 * chega quase ao topo da viewport, a tinta dispara (data-stage-ink-trigger, stage.timing.ts);
 * se o texto ainda estiver na tela quando a tinta cobrir tudo, sai com fade.
 *
 * Entrada (maior e desfocado → nítido), um elemento de cada vez:
 *   título — quando entra pela parte de baixo da tela (aboutTitleEnterAt, [data-about-title="in"]);
 *   tópicos 01–03 e parágrafo — em sequência automática depois do título
 *   (aboutSequence* em stage.timing.ts) ou, se o scroll for rápido, quando cada um chega a
 *   aboutStepEnterAt da tela — o que vier primeiro ([data-about-step-state="in"], StageVisual).
 * Acima do conteúdo há um trecho extra de scroll (--about-lead) com bolhas de ar subindo
 * (AboutBubbles): cria distância entre o nado do polvo e o texto, sem exigir leitura.
 */

const lines = [
  "estratégia em resultados",
  "marcas em histórias envolventes",
  "presença em relevância",
] as const;

/**
 * Bolhas estáticas (Figma 387:95–100) — fallback das bolhas animadas (AboutBubbles) sem JS,
 * com movimento reduzido ou hardware fraco.
 * x/y relativos ao título (373:77, x 792 / y 771.514), tamanho e opacidade do traço do Figma.
 */
const bubbles = [
  { id: "387:99", x: 111, y: -579.425, size: 60, alpha: 0.38 },
  { id: "387:98", x: 41.5, y: -477.673, size: 74.5, alpha: 0.38 },
  { id: "387:97", x: 106, y: -383.498, size: 89.967, alpha: 0.38 },
  { id: "387:100", x: 40.983, y: -251.779, size: 120, alpha: 0.07 },
  { id: "387:96", x: 116, y: -243.481, size: 89.967, alpha: 0.38 },
  { id: "387:95", x: -9, y: -158.514, size: 120, alpha: 0.38 },
] as const;

export function About() {
  return (
    <section id="sobre" className={styles.about} aria-labelledby="sobre-title">
      {/* bolhas animadas (canvas, client-only); as estáticas abaixo são o fallback */}
      <AboutBubbles />
      {/* sai com fade se ainda estiver na tela quando a tinta cobrir tudo (data-ink no palco) */}
      <div className={styles.frame}>
        <div className={styles.content}>
          <div className={styles.bubbles} aria-hidden="true">
            {bubbles.map((bubble) => (
              <span
                key={bubble.id}
                className={styles.bubble}
                style={
                  {
                    "--bx": bubble.x,
                    "--by": bubble.y,
                    "--bs": bubble.size,
                    "--ba": bubble.alpha,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          <h2
            id="sobre-title"
            className={`${styles.title} ${styles.enter}`}
            data-stage-about-title
          >
            transformar
          </h2>

          <ol className={styles.lines}>
            {lines.map((line, index) => (
              <li key={line} className={`${styles.line} ${styles.enter}`} data-about-step>
                <span className={styles.number} aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {line}
              </li>
            ))}
          </ol>

          <p
            className={`${styles.text} ${styles.enter}`}
            data-about-step
            data-stage-ink-trigger
          >
            Um estúdio criativo que alinha design, marketing e tecnologia para proporcionar valor e
            percepção extraordinários para marcas e empresas diferenciadas.
          </p>
        </div>
      </div>
    </section>
  );
}
