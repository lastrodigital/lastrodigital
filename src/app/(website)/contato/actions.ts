"use server";

import { headers } from "next/headers";
import { getCountry } from "@/components/sections/contact/countries";
import { formatPhone, onlyDigits, phoneError } from "@/components/sections/contact/phone-mask";
import {
  BUDGETS,
  HONEYPOT,
  LIMITS,
  SERVICES,
  STARTED_AT,
  type ContactResult,
} from "@/components/sections/contact/contact.options";

/*
 * Envio do formulário de contato (página /contato) pelo Resend (https://resend.com),
 * chamado direto pela API HTTP (sem SDK). Variáveis de ambiente (só servidor):
 * - RESEND_API_KEY (obrigatória) — chave da API do Resend;
 * - CONTACT_TO   — quem recebe (padrão: antoniowilson@lastrodigital.agency);
 * - CONTACT_FROM — remetente, de um domínio verificado no Resend
 *                  (padrão: "Site Lastro Digital <site@lastrodigital.agency>").
 * O "responder" do email vai para o visitante (reply_to).
 *
 * Anti-spam: campo-isca (HONEYPOT), tempo mínimo de preenchimento e limite de envios por IP.
 * Nos dois primeiros, o robô recebe "sucesso" e nada é enviado. O limite por IP fica na
 * memória da instância (na Vercel, cada instância conta à parte) — suficiente para um
 * formulário de contato; se houver abuso, trocar por um contador compartilhado.
 */

const DEFAULT_TO = "antoniowilson@lastrodigital.agency";
const DEFAULT_FROM = "Site Lastro Digital <site@lastrodigital.agency>";

/** preenchido em menos que isso = robô */
const MIN_FILL_MS = 3000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const hits = new Map<string, number[]>();

const GENERIC_ERROR =
  "Não foi possível enviar agora. Tente de novo em instantes ou fale com a gente pelo WhatsApp.";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function sendContact(data: FormData): Promise<ContactResult> {
  // --- anti-spam (silencioso) ---
  if (text(data, HONEYPOT)) return { ok: true };
  const startedAt = Number(text(data, STARTED_AT));
  if (!Number.isFinite(startedAt) || Date.now() - startedAt < MIN_FILL_MS) return { ok: true };

  const ip = await clientIp();
  if (!allow(ip)) {
    return { ok: false, error: "Muitos envios seguidos. Aguarde alguns minutos e tente de novo." };
  }

  // --- validação (o cliente já valida; aqui é a fonte de verdade) ---
  const services = data.getAll("servicos").map(String);
  const nome = text(data, "nome");
  const email = text(data, "email");
  const iso = text(data, "ddi");
  const digits = onlyDigits(text(data, "telefone"));
  const empresa = text(data, "empresa");
  const projeto = text(data, "projeto");
  const budget = text(data, "budget");

  const country = getCountry(iso);
  const invalid =
    services.length === 0 ||
    services.some((s) => !SERVICES.some((o) => o.value === s)) ||
    !BUDGETS.some((o) => o.value === budget) ||
    nome.length < 2 ||
    nome.length > LIMITS.nome ||
    email.length > LIMITS.email ||
    !EMAIL_RE.test(email) ||
    country.iso !== iso ||
    phoneError(digits, iso) !== "" ||
    empresa.length > LIMITS.empresa ||
    projeto.length > LIMITS.projeto;
  if (invalid) return { ok: false, error: "Confira os campos do formulário e tente de novo." };

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[contato] RESEND_API_KEY não configurada");
    return { ok: false, error: GENERIC_ERROR };
  }

  // --- email ---
  const fields: [string, string][] = [
    ["Interesses", services.map((s) => label(SERVICES, s)).join(", ")],
    ["Nome", nome],
    ["Email", email],
    ["Telefone", `+${country.dial} ${formatPhone(digits, iso)} (${country.name})`],
    ["Empresa", empresa || "—"],
    ["Budget", label(BUDGETS, budget)],
    ["Sobre o projeto", projeto || "—"],
  ];

  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1d1d1f">
<h2 style="margin:0 0 16px;font-size:20px">Novo contato pelo site</h2>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse">
${fields
  .map(
    ([k, v]) =>
      `<tr><td style="padding:6px 16px 6px 0;vertical-align:top;font-weight:bold;white-space:nowrap">${k}</td><td style="padding:6px 0;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`,
  )
  .join("\n")}
</table>
<p style="margin:24px 0 0;font-size:13px;color:#6e6e73">Responda este email para falar direto com ${escapeHtml(nome)}.</p>
</div>`;
  const plain = `Novo contato pelo site\n\n${fields.map(([k, v]) => `${k}: ${v}`).join("\n")}\n`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || DEFAULT_FROM,
        to: [process.env.CONTACT_TO || DEFAULT_TO],
        reply_to: email,
        subject: `Novo contato pelo site — ${nome.replace(/[\r\n]+/g, " ")}`,
        html,
        text: plain,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("[contato] Resend respondeu", response.status, await response.text());
      return { ok: false, error: GENERIC_ERROR };
    }
  } catch (error) {
    console.error("[contato] falha ao chamar o Resend", error);
    return { ok: false, error: GENERIC_ERROR };
  }

  return { ok: true };
}

function text(data: FormData, key: string) {
  const value = data.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function label(options: { value: string; label: string }[], value: string) {
  return options.find((o) => o.value === value)?.label ?? value;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "desconhecido";
}

function allow(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  // limpeza simples para o mapa não crescer sem limite
  if (hits.size > 1000) {
    for (const [key, times] of hits) if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(key);
  }
  return true;
}
