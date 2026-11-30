import styles from "./About.module.css";

/**
 * Sobre — Figma: sessao_sobre (353:286), box_text (353:288).
 *
 * Server Component: só o texto. O fundo e o polvo vêm do palco da Home (HomeStage),
 * fixos na viewport; esta seção apenas rola até o bloco assumir a posição do Figma.
 */
export function About() {
  return (
    <section id="sobre" className={styles.about} aria-labelledby="sobre-title">
      {/* data-stage-content: quando sai da viewport, começa a saída com tinta (HomeStage) */}
      <div className={styles.box} data-stage-content>
        <h2 id="sobre-title" className={styles.title}>
          <span className={styles.kicker}>transformar</span>
          <span className={styles.lines}>
            estratégia em resultados
            <br />
            marcas em histórias envolventes
            <br />
            presença em relevância
          </span>
        </h2>
        <p className={styles.text}>
          Um estúdio criativo que alinha design, marketing e tecnologia para proporcionar valor e
          percepção extraordinários para marcas e empresas diferenciadas.
        </p>
      </div>
    </section>
  );
}
