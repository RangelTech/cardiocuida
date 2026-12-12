import { Activity, BellRing, CalendarDays, FileHeart, FlaskConical, Lock, LineChart, ShieldCheck, Smartphone } from "lucide-react";
import { Link } from "react-router";
import { BotaoWhats, Cabecalho, CelularApp, Rodape, SeloLoja } from "./partes";

const PASSOS = [
  { t: "Receba o convite", d: "Ao começar o acompanhamento, a equipe da Dra. envia um convite para o seu e-mail ou WhatsApp." },
  { t: "Crie sua senha", d: "Você cria a senha, lê e aceita os termos de uso e a política de privacidade." },
  { t: "Acompanhe sua evolução", d: "Registre pressão e peso, envie exames e veja receitas e orientações. A Dra. acompanha de perto." },
];

const RECURSOS = [
  { i: Activity, t: "Pressão e medidas", d: "Registro guiado da pressão (com orientação de como medir), peso e cintura. Gráficos com sua meta." },
  { i: FileHeart, t: "Receitas e documentos", d: "O PDF original assinado pela Dra., com o selo da assinatura digital e o link para validar no ITI." },
  { i: FlaskConical, t: "Exames", d: "Envie foto ou PDF. A Dra. marca como visto, registra os resultados e deixa um comentário." },
  { i: CalendarDays, t: "Atividades combinadas", d: "O que foi combinado na consulta, dia a dia, com a meta semanal de exercício." },
  { i: LineChart, t: "Evolução e relatório", d: "Linha do tempo do seu acompanhamento e um relatório para levar à consulta." },
  { i: BellRing, t: "Consultas e lembretes", d: "Próxima consulta, confirmação de presença, calendário do celular e avisos da Dra." },
];

export default function OApp() {
  return (
    <div className="overflow-x-clip">
      <Cabecalho />
      <main className="pt-28 sm:pt-32">
        <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 sm:px-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-vinho-100 bg-papel px-4 py-1.5 text-sm font-medium text-vinho-700"><Smartphone className="size-4" />App CardioCuida</span>
            <h1 className="titulo-serif mt-6 text-[42px] font-semibold leading-[1.06] text-vinho-800 sm:text-[58px]">Seu acompanhamento com a Dra. Claudinelli, no bolso</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-suave">O CardioCuida é a área do paciente da Dra. Claudinelli Aguilar. Para quem está no Plano Semestral ou Anual: registros, exames, receitas e a sua evolução em um só lugar.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <SeloLoja loja="apple" />
              <SeloLoja loja="google" />
            </div>
            <p className="mt-5 text-[15px] text-suave">Enquanto os aplicativos chegam às lojas, use pelo navegador: <Link to="/entrar" className="font-semibold text-vinho-700 underline decoration-vinho-200 underline-offset-4">entrar no CardioCuida</Link>. No celular, dá para adicionar à tela inicial.</p>
          </div>
          <CelularApp className="rotate-2" />
        </section>

        <section className="bg-papel py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <h2 className="titulo-serif max-w-2xl text-[34px] font-semibold leading-tight text-vinho-800 sm:text-[42px]">Tudo o que você precisa entre as consultas</h2>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {RECURSOS.map(({ i: I, t, d }) => (
                <div key={t} className="rounded-cartao border border-linha bg-creme/60 p-7">
                  <div className="grid size-12 place-items-center rounded-2xl bg-vinho-600 text-white"><I className="size-6" /></div>
                  <p className="mt-5 text-lg font-semibold">{t}</p>
                  <p className="mt-2 leading-relaxed text-suave">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20">
          <div className="mx-auto max-w-5xl px-5 sm:px-8">
            <h2 className="titulo-serif text-center text-[34px] font-semibold text-vinho-800 sm:text-[42px]">Como começar</h2>
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {PASSOS.map((p, i) => (
                <li key={p.t} className="relative rounded-cartao border border-linha bg-papel p-7">
                  <span className="titulo-serif text-5xl font-semibold text-vinho-100">0{i + 1}</span>
                  <p className="mt-3 text-lg font-semibold">{p.t}</p>
                  <p className="mt-2 leading-relaxed text-suave">{p.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="px-5 pb-24 sm:px-8">
          <div className="mx-auto grid max-w-7xl gap-8 rounded-[32px] bg-vinho-900 p-10 text-white sm:p-14 lg:grid-cols-[auto_1fr] lg:items-center">
            <div className="grid size-16 place-items-center rounded-2xl bg-white/10"><ShieldCheck className="size-8" /></div>
            <div>
              <h2 className="titulo-serif text-[30px] font-semibold">Seus dados de saúde protegidos</h2>
              <p className="mt-3 max-w-3xl leading-relaxed text-white/75">Conexão criptografada, arquivos guardados cifrados, senha com bloqueio contra tentativas, registro de quem acessou cada informação e respeito à LGPD. Você pode baixar seus dados ou excluir sua conta a qualquer momento, pelo próprio app.</p>
              <div className="mt-6 flex flex-wrap gap-4 text-sm">
                <Link to="/privacidade" className="inline-flex items-center gap-1.5 text-white/90 underline decoration-white/30 underline-offset-4 hover:text-white"><Lock className="size-4" />Política de privacidade</Link>
                <Link to="/termos" className="text-white/90 underline decoration-white/30 underline-offset-4 hover:text-white">Termos de uso</Link>
                <Link to="/excluir-conta" className="text-white/90 underline decoration-white/30 underline-offset-4 hover:text-white">Excluir conta</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Rodape />
      <BotaoWhats />
    </div>
  );
}
