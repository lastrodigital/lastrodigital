import styles from "./TopBlur.module.css";

/**
 * Blur do topo — pedido do designer (não está no Figma): o conteúdo que sai da tela pelo topo
 * passa desfocado sob a logo. Usado nas páginas de case e na página de contato.
 */
export function TopBlur() {
  return (
    <div className={`${styles.topBlur} intro-fade`} aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  );
}
