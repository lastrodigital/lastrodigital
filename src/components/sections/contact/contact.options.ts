/**
 * Opções do formulário de contato — compartilhadas pelo formulário (cliente) e pela
 * validação do envio (servidor, `app/(website)/contato/actions.ts`).
 */

export type Option = { value: string; label: string };

/** Figma 539:262 + 539:292 — duas linhas de 4 (a quebra é do Figma) */
export const SERVICE_ROWS: Option[][] = [
  [
    { value: "design", label: "design" },
    { value: "desenvolvimento", label: "desenvolvimento" },
    { value: "branding", label: "branding" },
    { value: "marketing", label: "marketing" },
  ],
  [
    { value: "social", label: "social" },
    { value: "ecommerce", label: "ecommerce" },
    { value: "nao-sei", label: "não sei ao certo" },
    { value: "cafe", label: "apenas um café" },
  ],
];

/** Figma 539:325 */
export const BUDGETS: Option[] = [
  { value: "ate-5mil", label: "menos de 5mil" },
  { value: "5mil-10mil", label: "5mil a 10mil" },
  { value: "10mil-20mil", label: "10mil a 20mil" },
  { value: "acima-20mil", label: "acima de 20 mil" },
];

export const SERVICES = SERVICE_ROWS.flat();

/** limites de tamanho (validados no servidor; `maxLength` no cliente) */
export const LIMITS = { nome: 120, email: 200, empresa: 120, projeto: 5000 } as const;

/** nome do campo-isca (anti-spam): invisível para pessoas, robôs costumam preencher */
export const HONEYPOT = "site";
/** campo com o instante em que o formulário apareceu (anti-spam: envio rápido demais) */
export const STARTED_AT = "inicio";

export type ContactResult = { ok: true } | { ok: false; error: string };
