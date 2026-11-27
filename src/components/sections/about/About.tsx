import styles from "./About.module.css";

/**
 * Sobre — Figma: sessao_sobre (353:286), box_text (353:288).
 *
 * Server Component: só o texto. O fundo e o polvo vêm do palco da Home (HomeStage),
 * fixos na viewport; esta seção apenas rola até o bloco assumir a posição do Figma.
 */
export function About() {
  return (
    <section id="sobre" className={styles.about} aria-label="Sobre a Lastro Digital">
      <div className={styles.box}>
        <p className={styles.text}>
          Uma agência digital multidisciplinar que transforma estratégia em resultados, marcas
          em histórias envolventes e presença em relevância
        </p>
      </div>
    </section>
  );
}
