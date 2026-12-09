/**
 * Máscara do campo Telefone (página de contato).
 * Brasil: "(11) 1234 5678" (fixo, 10 dígitos) ou "(11) 9 1234 5678" (celular, 11 dígitos) —
 * o mesmo desenho do placeholder do Figma "(xx) 0 0000 0000". Outros países: só dígitos,
 * agrupados de 4 em 4 a partir do fim (sem regra por país — PROVISÓRIO).
 */

export const BR_MAX_DIGITS = 11;
/** E.164: até 15 dígitos com o DDI */
export const INTL_MAX_DIGITS = 14;

export function maxDigits(iso: string) {
  return iso === "BR" ? BR_MAX_DIGITS : INTL_MAX_DIGITS;
}

export function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function formatPhone(digits: string, iso: string) {
  if (!digits) return "";
  return iso === "BR" ? formatBR(digits) : formatIntl(digits);
}

function formatBR(d: string) {
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  if (d.length === 11) return `(${ddd}) ${rest[0]} ${rest.slice(1, 5)} ${rest.slice(5)}`;
  return rest.length > 4 ? `(${ddd}) ${rest.slice(0, 4)} ${rest.slice(4)}` : `(${ddd}) ${rest}`;
}

function formatIntl(d: string) {
  const groups: string[] = [];
  for (let end = d.length; end > 0; end -= 4) groups.unshift(d.slice(Math.max(0, end - 4), end));
  return groups.join(" ");
}

/** posição do cursor logo depois do n-ésimo dígito do texto formatado */
export function caretAfterDigit(formatted: string, n: number) {
  if (n <= 0) return formatted.startsWith("(") ? 1 : 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i]) && ++seen === n) return i + 1;
  }
  return formatted.length;
}

/** mensagem de validação (vazia = válido); campo obrigatório */
export function phoneError(digits: string, iso: string) {
  if (!digits) return "Informe seu telefone.";
  if (iso === "BR") {
    return digits.length === 10 || digits.length === 11 ? "" : "Informe o DDD e o número: (xx) 0 0000 0000.";
  }
  return digits.length >= 6 ? "" : "Informe o código de área e o número.";
}
