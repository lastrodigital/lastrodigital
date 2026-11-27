import Image from "next/image";
import Link from "next/link";

/**
 * Navbar global — Figma: node 353:195 (navbar_container).
 * Sobreposta ao topo da página (posição absoluta), como no layout.
 *
 * Pendências (aguardando definição no Figma):
 * - comportamento do seletor de tema (claro/escuro);
 * - conteúdo e animação do menu.
 */
export function SiteHeader() {
  return (
    <header className="absolute inset-x-0 top-0 z-20 flex h-[118px] items-center px-4 md:px-5">
      <Link href="/" aria-label="Lastro Digital — página inicial" className="shrink-0">
        <Image
          src="/assets/images/logo-lastro.svg"
          alt="Lastro Digital"
          width={228}
          height={78}
          unoptimized
          className="w-[160px] md:w-[228px]"
          style={{ height: "auto" }}
        />
      </Link>

      <nav aria-label="Principal" className="flex flex-1 items-center justify-end gap-5">
        <button
          type="button"
          aria-label="Alternar tema"
          className="block h-[36px] w-[67px] shrink-0 cursor-pointer rounded-full"
        >
          <Image
            src="/assets/icons/theme-toggle-light.svg"
            alt=""
            width={67}
            height={36}
            unoptimized
          />
        </button>

        <button
          type="button"
          aria-label="Abrir menu"
          className="flex shrink-0 cursor-pointer items-center justify-center rounded-[40px] border border-brand p-[10px]"
        >
          <Image src="/assets/icons/menu.svg" alt="" width={24} height={24} unoptimized />
        </button>
      </nav>
    </header>
  );
}
