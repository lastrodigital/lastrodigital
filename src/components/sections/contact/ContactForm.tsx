"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type CSSProperties,
  type FormEvent,
} from "react";
import Image from "next/image";
import { sendContact } from "@/app/(website)/contato/actions";
import { BUDGETS, HONEYPOT, LIMITS, SERVICE_ROWS, STARTED_AT } from "./contact.options";
import { countries, DEFAULT_COUNTRY, getCountry } from "./countries";
import { caretAfterDigit, formatPhone, maxDigits, onlyDigits, phoneError } from "./phone-mask";
import styles from "./Contact.module.css";

const SERVICES_ERROR = "Escolha pelo menos uma opção.";

/*
 * Entrada no carregamento só nos primeiros blocos (logo depois do título). O formulário não
 * usa entrada ao rolar: os campos de baixo e o botão ficam sempre visíveis (pedido do designer).
 */
const intro = (delay: number) =>
  ({ "--intro-delay": `calc(var(--intro-heading) + ${delay}ms)`, "--intro-y": "16px" }) as CSSProperties;

/**
 * Formulário de contato — Figma 539:201. Comportamento (pedido do designer):
 * - interesses: seleção múltipla (checkbox); estados do Figma "selecion_hover hover" (541:343)
 *   e "selecion_hover clicked" (539:304) aplicados a todas as opções;
 * - texto digitado em #00BBC7;
 * - telefone: DDI com Brasil (+55) por padrão e lista dos demais (select nativo, PROVISÓRIO —
 *   o Figma não desenha a lista aberta) + máscara com os parênteses do DDD (phone-mask.ts);
 * - sobre o projeto: texto livre em várias linhas (cresce com o conteúdo);
 * - budget: escolha única (radio).
 *
 * Obrigatórios: interesses (≥ 1), nome, email, telefone, budget — o Figma marca como
 * "(opcional)" só Empresa e Sobre o projeto. Validação nativa do navegador (mensagens em pt-BR).
 *
 * Envio: Server Action `sendContact` (Resend; validação, campo-isca e limite no servidor).
 * Chamada a partir do onSubmit (e não por `<form action>`) para o formulário não ser
 * limpo quando o envio falha. Enquanto envia, o botão mostra "Enviando…"; depois, mensagem
 * de sucesso (formulário limpo) ou de erro abaixo do botão — estados PROVISÓRIOS (não estão no Figma).
 */
export function ContactForm() {
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [digits, setDigits] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const phoneRef = useRef<HTMLInputElement>(null);
  const servicesRef = useRef<HTMLFieldSetElement>(null);
  const startedRef = useRef<HTMLInputElement>(null);
  const projectRef = useRef<HTMLTextAreaElement>(null);
  /** dígitos antes do cursor, para recolocá-lo depois de reformatar */
  const pendingCaret = useRef<number | null>(null);

  const selected = getCountry(country);
  const formatted = formatPhone(digits, country);

  useLayoutEffect(() => {
    const input = phoneRef.current;
    const n = pendingCaret.current;
    pendingCaret.current = null;
    if (!input || n === null || document.activeElement !== input) return;
    const pos = caretAfterDigit(formatted, n);
    input.setSelectionRange(pos, pos);
  }, [formatted]);

  useEffect(() => {
    phoneRef.current?.setCustomValidity(phoneError(digits, country));
  }, [digits, country]);

  useEffect(() => updateServicesValidity(), []);

  // instante em que o formulário apareceu (anti-spam no servidor: envio rápido demais = robô)
  useEffect(() => {
    if (startedRef.current) startedRef.current.value = String(Date.now());
  }, []);

  function updateServicesValidity() {
    const boxes = servicesRef.current?.querySelectorAll<HTMLInputElement>("input[type=checkbox]");
    if (!boxes?.length) return;
    const any = Array.from(boxes).some((box) => box.checked);
    boxes[0].setCustomValidity(any ? "" : SERVICES_ERROR);
  }

  function onPhoneChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const raw = input.value;
    const caret = input.selectionStart ?? raw.length;
    let next = onlyDigits(raw);
    let before = onlyDigits(raw.slice(0, caret)).length;

    // apagou só um separador ("(", ")", espaço): apaga o dígito vizinho
    if (next === digits && raw.length < formatted.length) {
      const forward = (event.nativeEvent as InputEvent).inputType === "deleteContentForward";
      if (forward) next = next.slice(0, before) + next.slice(before + 1);
      else if (before > 0) {
        next = next.slice(0, before - 1) + next.slice(before);
        before -= 1;
      }
    }

    const max = maxDigits(country);
    pendingCaret.current = Math.min(before, max);
    setDigits(next.slice(0, max));
  }

  function onCountryChange(event: ChangeEvent<HTMLSelectElement>) {
    const iso = event.target.value;
    setCountry(iso);
    setDigits((d) => d.slice(0, maxDigits(iso)));
    phoneRef.current?.focus();
  }

  function onTextareaInput(event: FormEvent<HTMLTextAreaElement>) {
    const el = event.currentTarget;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // a validação nativa já passou
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setResult(null);
    startTransition(async () => {
      let res;
      try {
        res = await sendContact(data);
      } catch {
        res = { ok: false as const, error: "Não foi possível enviar agora. Verifique sua conexão e tente de novo." };
      }
      if (res.ok) {
        form.reset();
        setDigits("");
        setCountry(DEFAULT_COUNTRY);
        if (projectRef.current) projectRef.current.style.height = "";
        if (startedRef.current) startedRef.current.value = String(Date.now());
        updateServicesValidity();
        setResult({ ok: true, message: "Mensagem enviada! Em breve a gente entra em contato." });
      } else {
        setResult({ ok: false, message: res.error });
      }
    });
  }

  const countryActive = country !== DEFAULT_COUNTRY || digits.length > 0;

  return (
    <form className={styles.form} onSubmit={onSubmit} onInput={() => setResult(null)}>
      {/* anti-spam: fora da tela, fora do Tab e ignorado por leitores de tela */}
      <div className={styles.honeypot} aria-hidden="true">
        <label>
          Não preencha este campo
          <input type="text" name={HONEYPOT} tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <input ref={startedRef} type="hidden" name={STARTED_AT} defaultValue="" />

      <fieldset
        ref={servicesRef}
        className={`${styles.group} intro-rise`}
        onChange={updateServicesValidity}
        style={intro(150)}
      >
        <legend className={styles.label}>Estou interessado(a) em... (escolha à vontade)</legend>
        <div className={styles.chipRows}>
          {SERVICE_ROWS.map((row, i) => (
            <div key={i} className={styles.chipRow}>
              {row.map((option) => (
                <Chip key={option.value} type="checkbox" name="servicos" {...option} />
              ))}
            </div>
          ))}
        </div>
      </fieldset>

      <div className={`${styles.fieldName} intro-rise`} style={intro(250)}>
        <label className={styles.label} htmlFor="contato-nome">
          Nome
        </label>
        <input
          id="contato-nome"
          className={styles.input}
          name="nome"
          type="text"
          autoComplete="name"
          maxLength={LIMITS.nome}
          placeholder="Seu nome completo"
          required
        />
      </div>

      <div className={`${styles.field} intro-rise`} style={intro(320)}>
        <label className={styles.label} htmlFor="contato-email">
          Email
        </label>
        <input
          id="contato-email"
          className={styles.input}
          name="email"
          type="email"
          autoComplete="email"
          maxLength={LIMITS.email}
          placeholder="Seu melhor email"
          required
        />
      </div>

      <div className={`${styles.field} ${styles.pair} intro-rise`} style={intro(390)}>
        <div>
          <label className={styles.label} htmlFor="contato-telefone">
            Telefone
          </label>
          <div className={styles.phone}>
            <div className={styles.country} data-active={countryActive ? "" : undefined}>
              <span aria-hidden="true">
                {selected.iso} +{selected.dial}
              </span>
              <Image
                className={styles.countryArrow}
                src="/assets/icons/arrow-select.svg"
                alt=""
                width={11.6}
                height={14}
                unoptimized
              />
              <select
                className={styles.countrySelect}
                name="ddi"
                value={country}
                onChange={onCountryChange}
                aria-label={`Código do país: ${selected.name} (+${selected.dial})`}
              >
                {countries.map((c) => (
                  <option key={c.iso} value={c.iso}>
                    {c.name} (+{c.dial})
                  </option>
                ))}
              </select>
            </div>
            <input
              ref={phoneRef}
              id="contato-telefone"
              className={`${styles.input} ${styles.phoneInput}`}
              name="telefone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder={country === "BR" ? "(xx) 0 0000 0000" : "código de área e número"}
              value={formatted}
              onChange={onPhoneChange}
              required
            />
          </div>
        </div>

        <div>
          <label className={styles.label} htmlFor="contato-empresa">
            Empresa (opcional)
          </label>
          <input
            id="contato-empresa"
            className={styles.input}
            name="empresa"
            type="text"
            autoComplete="organization"
            maxLength={LIMITS.empresa}
            placeholder="Empresa ou marca"
          />
        </div>
      </div>

      <div className={styles.fieldAbout}>
        <label className={styles.label} htmlFor="contato-projeto">
          Sobre o projeto (opcional)
        </label>
        <textarea
          id="contato-projeto"
          className={`${styles.input} ${styles.textarea}`}
          name="projeto"
          rows={4}
          maxLength={LIMITS.projeto}
          ref={projectRef}
          placeholder="objetivo, referências, site atual, problema a ser resolvido, etc..."
          onInput={onTextareaInput}
        />
      </div>

      <fieldset className={`${styles.group} ${styles.budget}`}>
        <legend className={styles.label}>Budget</legend>
        <div className={styles.chipRows}>
          <div className={styles.chipRow}>
            {BUDGETS.map((option) => (
              <Chip key={option.value} type="radio" name="budget" required {...option} />
            ))}
          </div>
        </div>
      </fieldset>

      <div className={styles.actions}>
        <button type="submit" className={styles.submit} disabled={pending} aria-busy={pending}>
          {pending ? "Enviando…" : "Enviar informações"}
        </button>
        <p className={styles.status} role="status" data-error={result && !result.ok ? "" : undefined}>
          {result?.message ?? ""}
        </p>
      </div>
    </form>
  );
}

function Chip({
  type,
  name,
  value,
  label,
  required,
}: {
  type: "checkbox" | "radio";
  name: string;
  value: string;
  label: string;
  required?: boolean;
}) {
  return (
    <label className={styles.chip}>
      <input className={styles.chipInput} type={type} name={name} value={value} required={required} />
      <span className={styles.chipFace}>{label}</span>
    </label>
  );
}
