/**
 * Páginas exigidas pelas lojas e pela LGPD. Texto-base para revisão jurídica da Dra. (controladora) — a Rangel Tech é a
 * operadora. Versão dos termos: 2026-12-12.
 */
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Cabecalho, Rodape } from "./partes";
import { linkWhats } from "./conteudo";

const SUPORTE_EMAIL = "suporte@rangeltech.net";

function Pagina({ titulo, atualizado, children }: { titulo: string; atualizado?: string; children: ReactNode }) {
  return (
    <div>
      <Cabecalho />
      <main className="mx-auto max-w-3xl px-5 pb-24 pt-32 sm:px-8">
        <h1 className="titulo-serif text-[40px] font-semibold leading-tight text-vinho-800">{titulo}</h1>
        {atualizado && <p className="mt-2 text-sm text-suave">Versão de {atualizado}</p>}
        <div className="mt-10 space-y-5 text-[16px] leading-relaxed text-tinta/90 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-tinta [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2">{children}</div>
      </main>
      <Rodape />
    </div>
  );
}

function Privacidade() {
  return (
    <Pagina titulo="Política de privacidade" atualizado="12/12/2026">
      <p>Esta política explica como o <strong>CardioCuida</strong>, a área do paciente da Dra. Claudinelli Aguilar (CRM 6781, RQE 2511, Goiânia-GO), trata os seus dados pessoais, de acordo com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p>
      <h2>Quem trata os seus dados</h2>
      <ul>
        <li><strong>Controladora:</strong> Dra. Claudinelli Aguilar, responsável pelo seu acompanhamento médico e pelas decisões sobre os seus dados.</li>
        <li><strong>Operadora:</strong> Rangel Tech, que desenvolve, hospeda e mantém a plataforma, seguindo apenas as instruções da controladora.</li>
      </ul>
      <h2>Quais dados</h2>
      <ul>
        <li>Identificação e contato: nome, data de nascimento, sexo, e-mail, celular.</li>
        <li>Dados de saúde (sensíveis): pressão arterial, pulso, peso, cintura, altura, exames, resultados, receitas e documentos médicos, atividades combinadas, consultas.</li>
        <li>Dados de uso: data e hora de acesso, endereço IP e registros de quem consultou as suas informações (para a sua segurança).</li>
      </ul>
      <h2>Para que usamos</h2>
      <p>Para o seu acompanhamento médico entre as consultas: a Dra. e a equipe autorizada veem os seus registros, enviam documentos e orientações, e o app avisa quando algo pede atenção (por exemplo, pressão acima do limite combinado). Não vendemos, não alugamos e não usamos os seus dados para publicidade.</p>
      <h2>Base legal</h2>
      <p>Tutela da saúde, em procedimento realizado por profissional de saúde (art. 11, II, "f", da LGPD), e o seu consentimento para itens opcionais, como notificações.</p>
      <h2>Com quem compartilhamos</h2>
      <p>Somente com a equipe da Dra. que participa do seu cuidado e com fornecedores de infraestrutura necessários ao funcionamento (servidor e envio de e-mail/notificação), sob contrato e com sigilo. Notificações nunca levam dado de saúde no texto.</p>
      <h2>Segurança</h2>
      <ul>
        <li>Conexão sempre criptografada (HTTPS) e arquivos guardados cifrados.</li>
        <li>Senha com bloqueio automático após tentativas erradas.</li>
        <li>Registro de cada acesso a dados de saúde.</li>
        <li>Backups protegidos.</li>
      </ul>
      <h2>Por quanto tempo</h2>
      <p>Enquanto a sua conta existir. Documentos médicos emitidos pela Dra. fazem parte do prontuário, que a lei manda guardar por no mínimo 20 anos (Lei nº 13.787/2018); eles ficam no prontuário oficial da Dra., não no app.</p>
      <h2>Os seus direitos</h2>
      <p>Você pode, a qualquer momento: confirmar e acessar os seus dados, corrigir dados, <strong>baixar os seus dados</strong> (Perfil &gt; Baixar meus dados), revogar o consentimento de notificações e <strong>excluir a sua conta</strong> (Perfil &gt; Excluir minha conta ou <Link to="/excluir-conta" className="text-vinho-700 underline">esta página</Link>).</p>
      <h2>Contato</h2>
      <p>Encarregada pelo tratamento de dados: Dra. Claudinelli Aguilar, pelo <a className="text-vinho-700 underline" href={linkWhats("Olá, tenho uma dúvida sobre privacidade no app CardioCuida.")} target="_blank" rel="noreferrer">WhatsApp do consultório</a>. Suporte técnico: {SUPORTE_EMAIL}.</p>
    </Pagina>
  );
}

function Termos() {
  return (
    <Pagina titulo="Termos de uso" atualizado="12/12/2026">
      <p>O CardioCuida é uma ferramenta de apoio ao acompanhamento médico da Dra. Claudinelli Aguilar. Ao usar o app, você concorda com estes termos.</p>
      <h2>O que o app é</h2>
      <p>Um canal para registrar dados de saúde (pressão, peso, cintura), enviar exames, receber documentos e orientações e acompanhar a sua evolução. As informações são vistas pela Dra. e pela equipe autorizada.</p>
      <h2>O que o app não é</h2>
      <ul>
        <li><strong>Não é atendimento de urgência.</strong> O app não é monitorado em tempo real. Em caso de dor no peito, falta de ar, desmaio, pressão muito alta ou qualquer sintoma grave, procure um pronto-socorro ou ligue 192 (SAMU).</li>
        <li>Não substitui a consulta médica nem faz diagnóstico.</li>
        <li>Não emite receitas: as receitas são feitas e assinadas pela Dra. no sistema dela; o app entrega o arquivo original.</li>
      </ul>
      <h2>Sua conta</h2>
      <p>O acesso é pessoal e por convite. Guarde a sua senha e não a compartilhe. Informe valores reais; medidas erradas podem levar a orientações erradas.</p>
      <h2>Disponibilidade</h2>
      <p>Trabalhamos para o app ficar sempre no ar, mas podem ocorrer interrupções para manutenção.</p>
      <h2>Encerramento</h2>
      <p>Você pode excluir a sua conta quando quiser. O acesso também pode ser encerrado ao fim do acompanhamento, com aviso.</p>
      <p>Dúvidas: {SUPORTE_EMAIL}.</p>
    </Pagina>
  );
}

function Excluir() {
  return (
    <Pagina titulo="Excluir minha conta" atualizado="12/12/2026">
      {new URLSearchParams(location.search).get("feito") === "1" && <p className="rounded-2xl bg-ok-fundo px-4 py-3 font-semibold text-ok">Sua conta foi excluída. Obrigado por ter usado o CardioCuida.</p>}
      <p>Você pode excluir a sua conta do CardioCuida a qualquer momento.</p>
      <h2>Pelo app (na hora)</h2>
      <p>Entre no CardioCuida, toque em <strong>Perfil</strong> e depois em <strong>Excluir minha conta</strong>. Confirme com a sua senha.</p>
      <h2>Sem acesso ao app</h2>
      <p>Peça a exclusão pelo <a className="text-vinho-700 underline" href={linkWhats("Olá, quero excluir minha conta do app CardioCuida.")} target="_blank" rel="noreferrer">WhatsApp do consultório</a> ou pelo e-mail {SUPORTE_EMAIL}, informando nome completo e o e-mail ou celular do acesso. Confirmamos a identidade e concluímos em até 15 dias.</p>
      <h2>O que é apagado</h2>
      <ul>
        <li>Acesso, senha, sessões e preferências.</li>
        <li>Registros de pressão, peso e cintura, atividades marcadas, exames que você enviou, notificações e consentimentos.</li>
      </ul>
      <h2>O que fica guardado e por quê</h2>
      <p>Documentos médicos emitidos pela Dra. (receitas, laudos, pedidos) e exames anexados pela equipe fazem parte do prontuário, que a lei manda guardar por no mínimo 20 anos (Lei nº 13.787/2018). Eles permanecem no prontuário da Dra., com sigilo médico. Guardamos também um registro mínimo de que a exclusão foi feita.</p>
    </Pagina>
  );
}

function Suporte() {
  return (
    <Pagina titulo="Suporte">
      <p>Precisa de ajuda com o CardioCuida?</p>
      <ul>
        <li><strong>Dúvidas sobre o seu tratamento, consultas e receitas:</strong> fale com o consultório pelo <a className="text-vinho-700 underline" href={linkWhats()} target="_blank" rel="noreferrer">WhatsApp</a>.</li>
        <li><strong>Problemas técnicos no app</strong> (acesso, senha, erro): {SUPORTE_EMAIL}. Respondemos em até 72 horas.</li>
        <li><strong>Esqueceu a senha?</strong> Use <Link to="/esqueci" className="text-vinho-700 underline">Esqueci minha senha</Link>.</li>
      </ul>
      <p className="rounded-2xl border border-[#f6c9c2] bg-perigo-fundo p-4">Em urgência (dor no peito, falta de ar, desmaio, pressão muito alta), não use o app: procure um pronto-socorro ou ligue <strong>192</strong>.</p>
    </Pagina>
  );
}

export default function Legal({ pagina }: { pagina: "privacidade" | "termos" | "excluir" | "suporte" }) {
  if (pagina === "privacidade") return <Privacidade />;
  if (pagina === "termos") return <Termos />;
  if (pagina === "excluir") return <Excluir />;
  return <Suporte />;
}
