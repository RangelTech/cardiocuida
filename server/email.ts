/**
 * E-mail de redefinição de senha pelo SMTP da casa (suporte@rangeltech.net). Configuração por ambiente:
 * CARDIO_SMTP_HOST, CARDIO_SMTP_PORT (465 = SSL), CARDIO_SMTP_USER, CARDIO_SMTP_PASS, CARDIO_SMTP_FROM.
 * Sem SMTP configurado o link vai só para o log do servidor (desenvolvimento).
 */
import nodemailer from "nodemailer";

const host = process.env.CARDIO_SMTP_HOST;
const porta = Number(process.env.CARDIO_SMTP_PORT || 465);
const transporte = host
  ? nodemailer.createTransport({ host, port: porta, secure: porta === 465, auth: { user: process.env.CARDIO_SMTP_USER, pass: process.env.CARDIO_SMTP_PASS } })
  : null;
const remetente = process.env.CARDIO_SMTP_FROM || `CardioCuida <${process.env.CARDIO_SMTP_USER ?? "suporte@rangeltech.net"}>`;

export const smtpLigado = () => !!transporte;

export async function enviarRedefinicao(para: string, nome: string, link: string): Promise<void> {
  if (!transporte) { console.log(`[esqueci] sem SMTP, link de redefinição: ${link}`); return; }
  const primeiro = (nome || "").trim().split(/\s+/)[0] || "";
  const texto = `Olá${primeiro ? ", " + primeiro : ""}.\n\nRecebemos um pedido para criar uma nova senha no CardioCuida. Para continuar, abra o link abaixo (vale por 1 hora):\n\n${link}\n\nSe não foi você, ignore este e-mail: sua senha continua a mesma.\n\nCardioCuida · Dra. Claudinelli Aguilar`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#2b1d1f;max-width:520px">
<p>Olá${primeiro ? ", " + primeiro.replace(/[<>&]/g, "") : ""}.</p>
<p>Recebemos um pedido para criar uma nova senha no <b>CardioCuida</b>. Para continuar, toque no botão abaixo. O link vale por 1 hora.</p>
<p style="margin:28px 0"><a href="${link}" style="background:#7a1f35;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;display:inline-block">Criar nova senha</a></p>
<p style="color:#6b5a5d;font-size:13px">Se não foi você, ignore este e-mail: sua senha continua a mesma.</p>
<p style="color:#6b5a5d;font-size:13px">CardioCuida · Dra. Claudinelli Aguilar</p></div>`;
  await transporte.sendMail({ from: remetente, to: para, subject: "CardioCuida: criar nova senha", text: texto, html });
}
