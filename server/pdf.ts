/**
 * PDF: (1) detectar assinatura digital e se o certificado é da ICP-Brasil, sem alterar nada;
 * (2) gerar PDFs simples para os dados de demonstração.
 * Detectar não é validar: quem valida é o ITI (validar.iti.gov.br). A tela diz isso.
 */

export interface Assinatura {
  assinado: boolean;
  icp: boolean;
  detalhe: string;
}

export function detectarAssinatura(pdf: Buffer): Assinatura {
  const txt = pdf.toString("latin1");
  const temSig = /\/Type\s*\/Sig\b/.test(txt) || /\/ByteRange\s*\[/.test(txt);
  if (!temSig) return { assinado: false, icp: false, detalhe: "Nenhuma assinatura digital encontrada no PDF." };
  const sub = txt.match(/\/SubFilter\s*\/([A-Za-z0-9.]+)/)?.[1] ?? "desconhecido";
  // O certificado vai dentro de /Contents <hex>. O emissor ICP-Brasil traz "ICP-Brasil" no nome (O=ICP-Brasil).
  let icp = txt.includes("ICP-Brasil");
  if (!icp) {
    for (const m of txt.matchAll(/\/Contents\s*<([0-9A-Fa-f\s]+)>/g)) {
      const bin = Buffer.from(m[1]!.replace(/\s/g, ""), "hex").toString("latin1");
      if (bin.includes("ICP-Brasil")) { icp = true; break; }
    }
  }
  return {
    assinado: true,
    icp,
    detalhe: icp ? `Assinatura digital ICP-Brasil encontrada (${sub}).` : `Assinatura digital encontrada (${sub}), sem cadeia ICP-Brasil identificada.`,
  };
}

/** Converte texto para WinAnsi (latin1) escapado para string literal de PDF. */
function lit(s: string): string {
  const limpo = s.normalize("NFC").replace(/[–—]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/·/g, "-");
  return limpo.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export interface LinhaPdf {
  texto: string;
  tam?: number;
  negrito?: boolean;
  cor?: [number, number, number];
  espaco?: number;
}

/** PDF de uma página A4 com linhas de texto. Suficiente para receitas/planos de demonstração. */
export function gerarPdf(linhas: LinhaPdf[], opts: { assinaturaFalsaIcp?: boolean } = {}): Buffer {
  let y = 790;
  const partes: string[] = [];
  // Faixa de marca no topo (bordô).
  partes.push("0.467 0.035 0.2 rg 0 812 595 30 re f");
  for (const l of linhas) {
    const tam = l.tam ?? 11;
    y -= l.espaco ?? tam + 7;
    const [r, g, b] = l.cor ?? [0.2, 0.12, 0.15];
    partes.push(`BT /${l.negrito ? "F2" : "F1"} ${tam} Tf ${r} ${g} ${b} rg 56 ${y} Td (${lit(l.texto)}) Tj ET`);
  }
  const conteudo = Buffer.from(partes.join("\n"), "latin1");
  const objs: Buffer[] = [];
  const add = (s: string | Buffer) => objs.push(typeof s === "string" ? Buffer.from(s, "latin1") : s);
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  add(Buffer.concat([Buffer.from(`<< /Length ${conteudo.length} >>\nstream\n`, "latin1"), conteudo, Buffer.from("\nendstream", "latin1")]));
  if (opts.assinaturaFalsaIcp) {
    // Só para a demonstração: um dicionário /Sig com o nome do emissor ICP-Brasil, para o selo aparecer.
    // Não é assinatura válida e o validador do ITI dirá isso.
    const certFake = Buffer.from("DEMONSTRACAO O=ICP-Brasil OU=AC SOLUTI Multipla v5 CN=DRA CLAUDINELLI AGUILAR", "latin1").toString("hex");
    add(`<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /adbe.pkcs7.detached /ByteRange [0 0 0 0] /Contents <${certFake}> /Name (Demonstracao) >>`);
  }
  const cab = Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1");
  const corpo: Buffer[] = [cab];
  const offsets: number[] = [];
  let pos = cab.length;
  objs.forEach((o, i) => {
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, "latin1"), o, Buffer.from("\nendobj\n", "latin1")]);
    offsets.push(pos);
    pos += b.length;
    corpo.push(b);
  });
  const xref = [`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)].join("");
  corpo.push(Buffer.from(`${xref}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`, "latin1"));
  return Buffer.concat(corpo);
}
