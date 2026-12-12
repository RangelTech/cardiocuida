import { ArrowRight, Award, BellRing, CalendarCheck, Check, ChevronDown, ClipboardCheck, Clock, FileHeart, FlaskConical, GraduationCap, HeartPulse, LineChart, MapPin, Quote, Scale, Shield, ShieldCheck, Sparkles, Star, Stethoscope, Target, TrendingDown, Users } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { cx } from "../ui";
import { CONSULTORIO, DEPOIMENTOS, DIFERENCIAIS, FAQ, HERO, METODO, PLANOS, PROBLEMAS, SOBRE, linkWhats } from "./conteudo";
import { BotaoWhats, Cabecalho, CelularApp, Rodape } from "./partes";

const surgir = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-80px" }, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } };

function Selo({ children, claro }: { children: ReactNode; claro?: boolean }) {
  return <span className={cx("inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em]", claro ? "text-vinho-200" : "text-magenta")}><i className={cx("h-px w-6", claro ? "bg-vinho-200" : "bg-magenta")} />{children}</span>;
}

function TituloSecao({ selo, titulo, texto, centro, claro }: { selo?: string; titulo: string; texto?: string; centro?: boolean; claro?: boolean }) {
  return (
    <motion.div {...surgir} className={cx("max-w-2xl", centro && "mx-auto text-center")}>
      {selo && <Selo claro={claro}>{selo}</Selo>}
      <h2 className={cx("titulo-serif mt-4 text-[34px] font-semibold leading-[1.12] sm:text-[44px]", claro ? "text-white" : "text-vinho-800")}>{titulo}</h2>
      {texto && <p className={cx("mt-4 text-lg leading-relaxed", claro ? "text-white/75" : "text-suave")}>{texto}</p>}
    </motion.div>
  );
}

function BotaoAgendar({ claro, className, texto = "Agendar Consulta" }: { claro?: boolean; className?: string; texto?: string }) {
  return (
    <a href={linkWhats()} target="_blank" rel="noreferrer" className={cx("group inline-flex h-14 items-center gap-2.5 rounded-full px-7 text-base font-semibold transition-all duration-200 active:scale-[0.98]", claro ? "bg-white text-vinho-800 hover:bg-creme" : "bg-vinho-600 text-white shadow-[0_8px_24px_-8px_rgb(119_9_51/0.6)] hover:bg-vinho-700", className)}>
      {texto}
      <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 80]);
  return (
    <section ref={ref} className="relative overflow-hidden pt-28 sm:pt-32">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-40 -top-40 size-[640px] rounded-full bg-[radial-gradient(circle,rgb(237_18_102/0.08),transparent_65%)]" />
        <div className="absolute -left-32 top-1/2 size-[520px] rounded-full bg-[radial-gradient(circle,rgb(119_9_51/0.07),transparent_65%)]" />
      </div>
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:pb-24">
        <div>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-vinho-100 bg-papel/80 px-4 py-1.5 text-sm font-medium text-vinho-700"><HeartPulse className="size-4" />{HERO.selo}</span>
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.08 }} className="titulo-serif mt-6 text-[44px] font-semibold leading-[1.04] text-vinho-800 sm:text-[60px] lg:text-[68px]">
            Depois dos 40, seu corpo pede um <em className="font-medium italic text-magenta">cuidado diferente</em>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.16 }} className="mt-6 max-w-xl text-lg leading-relaxed text-suave sm:text-xl">
            <strong className="font-semibold text-tinta">Dra. Claudinelli Aguilar</strong> — {HERO.subtitulo}
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.24 }} className="mt-9 flex flex-wrap items-center gap-3">
            <BotaoAgendar />
            <a href="#metodo" className="inline-flex h-14 items-center gap-2 rounded-full border border-linha bg-papel px-6 text-base font-semibold text-tinta transition hover:border-vinho-200">Conhecer o método</a>
          </motion.div>
          <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.4 }} className="mt-12 grid max-w-lg grid-cols-3 divide-x divide-linha border-t border-linha pt-6">
            {[["+30", "anos de experiência"], ["CRM", "6781"], ["RQE", "2511"]].map(([a, b]) => (
              <div key={b} className="px-4 first:pl-0">
                <dt className="titulo-serif text-[28px] font-semibold text-vinho-700">{a}</dt>
                <dd className="text-sm text-suave">{b}</dd>
              </div>
            ))}
          </motion.dl>
        </div>
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <motion.div style={{ y }} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="relative overflow-hidden rounded-t-[240px] rounded-b-[32px] bg-creme-escuro shadow-alta">
            <img src="/marca/hero.webp" alt="Dra. Claudinelli Aguilar, cardiologista em Goiânia" className="aspect-[4/5] w-full object-cover object-top" fetchPriority="high" />
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-vinho-900/35 to-transparent" />
          </motion.div>
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.5 }} className="absolute -left-4 bottom-16 flex items-center gap-3 rounded-2xl border border-white/60 bg-white/85 p-4 shadow-alta backdrop-blur-md sm:-left-10">
            <div className="grid size-11 place-items-center rounded-xl bg-vinho-600 text-white"><Award className="size-5" /></div>
            <div><p className="titulo-serif text-2xl font-semibold leading-none text-vinho-800">+30 anos</p><p className="mt-1 text-sm text-suave">de experiência</p></div>
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.65 }} className="absolute -right-3 top-20 hidden rounded-2xl border border-white/60 bg-white/85 p-4 shadow-alta backdrop-blur-md sm:block lg:-right-8">
            <p className="flex items-center gap-1.5 text-xs font-medium text-suave"><HeartPulse className="size-3.5 text-vinho-600" />Pressão hoje, 7h40</p>
            <p className="num mt-1 text-2xl font-bold text-tinta">124/80</p>
            <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-ok"><Check className="size-3.5" />dentro da meta</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

const ICONES_PROBLEMA = [TrendingDown, Sparkles, Scale, HeartPulse, ShieldCheck];
function Problemas() {
  return (
    <section className="bg-papel py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <TituloSecao selo={PROBLEMAS.selo} titulo={PROBLEMAS.titulo} texto={PROBLEMAS.texto} />
            <motion.div {...surgir} className="mt-8"><BotaoAgendar /></motion.div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {PROBLEMAS.itens.map((p, i) => {
              const I = ICONES_PROBLEMA[i]!;
              return (
                <motion.article key={p.titulo} {...surgir} transition={{ ...surgir.transition, delay: i * 0.05 }} className={cx("group rounded-cartao border border-linha bg-creme/60 p-7 transition duration-300 hover:-translate-y-1 hover:border-vinho-200 hover:bg-white hover:shadow-alta", i === 4 && "sm:col-span-2")}>
                  <div className="grid size-12 place-items-center rounded-2xl bg-vinho-50 text-vinho-600 transition group-hover:bg-vinho-600 group-hover:text-white"><I className="size-6" /></div>
                  <h3 className="mt-5 text-lg font-semibold text-tinta">{p.titulo}</h3>
                  <p className="mt-2 leading-relaxed text-suave">{p.texto}</p>
                </motion.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

const ICONES_SOBRE = [GraduationCap, Stethoscope, Clock, Target];
function Sobre() {
  return (
    <section id="sobre" className="scroll-mt-20 py-24 sm:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
        <motion.div {...surgir} className="relative mx-auto w-full max-w-md">
          <div className="absolute -inset-4 -z-10 rounded-[40px] bg-[linear-gradient(135deg,var(--color-vinho-100),transparent_60%)]" />
          <img src="/marca/sobre-2.webp" alt="Retrato da Dra. Claudinelli Aguilar" loading="lazy" className="aspect-[4/5] w-full rounded-[32px] object-cover object-top shadow-alta" />
          <div className="absolute -bottom-6 right-6 rounded-2xl bg-vinho-600 px-5 py-4 text-white shadow-alta">
            <p className="text-xs uppercase tracking-[0.14em] text-white/70">Graduada pela UFG</p>
            <p className="titulo-serif text-3xl font-semibold">1993</p>
          </div>
        </motion.div>
        <div>
          <TituloSecao selo={SOBRE.selo} titulo={SOBRE.titulo} />
          {SOBRE.paragrafos.map((p) => <motion.p key={p.slice(0, 20)} {...surgir} className="mt-5 text-[17px] leading-relaxed text-suave">{p}</motion.p>)}
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {SOBRE.cartoes.map((c, i) => {
              const I = ICONES_SOBRE[i]!;
              return (
                <motion.div key={c.titulo} {...surgir} transition={{ ...surgir.transition, delay: i * 0.06 }} className="flex gap-4 rounded-cartao border border-linha bg-papel p-5">
                  <I className="mt-0.5 size-6 shrink-0 text-vinho-600" />
                  <div><p className="font-semibold">{c.titulo}</p><p className="mt-1 text-[15px] leading-relaxed text-suave">{c.texto}</p></div>
                </motion.div>
              );
            })}
          </div>
          <motion.div {...surgir} className="mt-10"><BotaoAgendar /></motion.div>
        </div>
      </div>
    </section>
  );
}

const ICONES_METODO = [ClipboardCheck, Target, CalendarCheck, Users, LineChart];
function Metodo() {
  return (
    <section id="metodo" className="relative scroll-mt-20 overflow-hidden bg-vinho-900 py-24 text-white sm:py-28">
      <div className="pointer-events-none absolute -right-32 top-0 size-[560px] rounded-full bg-[radial-gradient(circle,rgb(237_18_102/0.16),transparent_65%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <motion.div {...surgir} className="mb-8 inline-flex items-center gap-3 rounded-2xl bg-white px-4 py-2.5">
            <img src="/marca/cardiofit.webp" alt="CardioFIT" className="h-10 w-auto" loading="lazy" />
          </motion.div>
          <TituloSecao selo={METODO.selo} titulo={METODO.titulo} texto={METODO.texto} claro />
        </div>
        <ol className="relative space-y-4">
          <span className="absolute bottom-8 left-[27px] top-8 w-px bg-gradient-to-b from-white/30 via-white/15 to-transparent" aria-hidden />
          {METODO.passos.map((p, i) => {
            const I = ICONES_METODO[i]!;
            return (
              <motion.li key={p.titulo} {...surgir} transition={{ ...surgir.transition, delay: i * 0.07 }} className="relative flex gap-5 rounded-cartao border border-white/10 bg-white/[0.04] p-6 backdrop-blur transition hover:bg-white/[0.08]">
                <div className="relative grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-vinho-700"><I className="size-6" /></div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-vinho-200">Passo 0{i + 1}</p>
                  <h3 className="mt-1 text-xl font-semibold">{p.titulo}</h3>
                  <p className="mt-2 leading-relaxed text-white/70">{p.texto}</p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function Planos() {
  return (
    <section id="planos" className="scroll-mt-20 py-24 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <TituloSecao selo="Planos de acompanhamento" titulo={PLANOS.titulo} texto="Os dois planos incluem o app CardioCuida para você registrar sua evolução e ficar perto da Dra. entre as consultas." centro />
        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {PLANOS.itens.map((p, i) => (
            <motion.article key={p.nome} {...surgir} transition={{ ...surgir.transition, delay: i * 0.08 }} className={cx("relative flex flex-col rounded-[28px] p-8 sm:p-10", p.destaque ? "bg-vinho-700 text-white shadow-[0_30px_60px_-30px_rgb(119_9_51/0.7)]" : "border border-linha bg-papel")}>
              {p.destaque && <span className="absolute right-8 top-8 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white">Recomendado</span>}
              <p className={cx("text-sm font-semibold uppercase tracking-[0.14em]", p.destaque ? "text-vinho-200" : "text-magenta")}>{p.duracao}</p>
              <h3 className={cx("titulo-serif mt-2 text-[32px] font-semibold", p.destaque ? "text-white" : "text-vinho-800")}>{p.nome}</h3>
              <p className={cx("mt-3 leading-relaxed", p.destaque ? "text-white/75" : "text-suave")}>{p.texto}</p>
              <ul className="mt-8 flex-1 space-y-3.5">
                {[...p.inclui, "App CardioCuida para acompanhar sua evolução"].map((x) => (
                  <li key={x} className="flex items-start gap-3">
                    <span className={cx("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", p.destaque ? "bg-white/20" : "bg-vinho-50 text-vinho-600")}><Check className="size-3.5" strokeWidth={3} /></span>
                    <span className={p.destaque ? "text-white/90" : "text-tinta"}>{x}</span>
                  </li>
                ))}
              </ul>
              <BotaoAgendar claro={p.destaque} className="mt-10 justify-center" />
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}

function SecaoApp() {
  const recursos = [
    { i: HeartPulse, t: "Pressão, peso e cintura", d: "Registre em segundos e veja sua evolução em gráficos, sempre comparada com a sua meta." },
    { i: FileHeart, t: "Receitas e documentos", d: "Receitas assinadas digitalmente, plano alimentar e pedidos de exame sempre à mão." },
    { i: FlaskConical, t: "Exames comentados", d: "Envie foto ou PDF dos seus exames e receba o comentário da Dra." },
    { i: BellRing, t: "Lembretes e consultas", d: "Próxima consulta, confirmação de presença e lembretes do que foi combinado." },
  ];
  return (
    <section id="app" className="scroll-mt-20 overflow-hidden bg-papel py-24 sm:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-16 px-5 sm:px-8 lg:grid-cols-2">
        <div>
          <TituloSecao selo="App CardioCuida" titulo="A Dra. perto de você entre uma consulta e outra" texto="Quem faz o acompanhamento recebe acesso ao CardioCuida, a área do paciente da Dra. Claudinelli no celular e no computador." />
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {recursos.map(({ i: I, t, d }, k) => (
              <motion.div key={t} {...surgir} transition={{ ...surgir.transition, delay: k * 0.06 }}>
                <div className="grid size-11 place-items-center rounded-xl bg-vinho-50 text-vinho-600"><I className="size-5" /></div>
                <p className="mt-4 font-semibold">{t}</p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-suave">{d}</p>
              </motion.div>
            ))}
          </div>
          <motion.div {...surgir} className="mt-10 flex flex-wrap gap-3">
            <Link to="/o-app" className="inline-flex h-14 items-center gap-2 rounded-full bg-vinho-600 px-7 font-semibold text-white transition hover:bg-vinho-700">Conhecer o app<ArrowRight className="size-5" /></Link>
            <Link to="/entrar" className="inline-flex h-14 items-center rounded-full border border-linha bg-creme px-7 font-semibold transition hover:border-vinho-200">Já sou paciente: entrar</Link>
          </motion.div>
        </div>
        <motion.div initial={{ opacity: 0, y: 40, rotate: -2 }} whileInView={{ opacity: 1, y: 0, rotate: -3 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="relative">
          <div className="absolute inset-0 -z-10 m-auto size-[420px] rounded-full bg-[radial-gradient(circle,var(--color-vinho-100),transparent_68%)]" />
          <CelularApp />
        </motion.div>
      </div>
    </section>
  );
}

const ICONES_DIF = [HeartPulse, Shield, Award, Users, Sparkles, Target];
function Diferenciais() {
  return (
    <section className="py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <TituloSecao selo={DIFERENCIAIS.selo} titulo={DIFERENCIAIS.titulo} centro />
        <div className="mt-14 grid gap-px overflow-hidden rounded-[28px] border border-linha bg-linha sm:grid-cols-2 lg:grid-cols-3">
          {DIFERENCIAIS.itens.map((d, i) => {
            const I = ICONES_DIF[i]!;
            return (
              <motion.div key={d.titulo} {...surgir} transition={{ ...surgir.transition, delay: i * 0.04 }} className="bg-papel p-8 transition hover:bg-white">
                <I className="size-7 text-vinho-600" strokeWidth={1.7} />
                <h3 className="mt-5 text-lg font-semibold">{d.titulo}</h3>
                <p className="mt-2 leading-relaxed text-suave">{d.texto}</p>
              </motion.div>
            );
          })}
        </div>
        <motion.div {...surgir} className="mt-12 text-center"><BotaoAgendar /></motion.div>
      </div>
    </section>
  );
}

function Depoimentos() {
  return (
    <section id="depoimentos" className="scroll-mt-20 bg-creme-escuro/60 py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <TituloSecao selo={DEPOIMENTOS.selo} titulo={DEPOIMENTOS.titulo} centro />
        <div className="mt-14 columns-1 gap-5 sm:columns-2 lg:columns-3">
          {DEPOIMENTOS.itens.map((d, i) => (
            <motion.figure key={d.nome} {...surgir} transition={{ ...surgir.transition, delay: (i % 3) * 0.06 }} className="mb-5 break-inside-avoid rounded-cartao border border-linha bg-papel p-7 shadow-suave">
              <div className="flex items-center justify-between">
                <div className="flex gap-0.5 text-[#d4a017]" aria-label="5 estrelas">{Array.from({ length: 5 }, (_, k) => <Star key={k} className="size-4 fill-current" />)}</div>
                <Quote className="size-6 text-vinho-100" />
              </div>
              <blockquote className="mt-4 text-[16px] leading-relaxed text-tinta">“{d.texto}”</blockquote>
              <figcaption className="mt-5 flex items-center gap-3 border-t border-linha pt-4">
                <span className="grid size-10 place-items-center rounded-full bg-vinho-50 font-semibold text-vinho-700">{d.nome[0]}</span>
                <span><span className="block font-semibold">{d.nome}</span><span className="block text-sm text-suave">{d.detalhe}</span></span>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function Duvidas() {
  const [aberta, setAberta] = useState<number | null>(0);
  return (
    <section id="duvidas" className="scroll-mt-20 py-24 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
        <TituloSecao selo={FAQ.selo} titulo={FAQ.titulo} texto="Ainda ficou alguma dúvida? Fale com a equipe pelo WhatsApp." />
        <div className="divide-y divide-linha border-y border-linha">
          {FAQ.itens.map((f, i) => (
            <div key={f.p}>
              <button className="flex w-full items-center justify-between gap-6 py-6 text-left" onClick={() => setAberta(aberta === i ? null : i)} aria-expanded={aberta === i}>
                <span className="text-lg font-semibold">{f.p}</span>
                <ChevronDown className={cx("size-5 shrink-0 text-vinho-600 transition-transform duration-300", aberta === i && "rotate-180")} />
              </button>
              <div className={cx("grid transition-all duration-300", aberta === i ? "grid-rows-[1fr] pb-6 opacity-100" : "grid-rows-[0fr] opacity-0")}>
                <p className="overflow-hidden leading-relaxed text-suave">{f.r}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Localizacao() {
  return (
    <section className="px-5 pb-24 sm:px-8 sm:pb-28">
      <motion.div {...surgir} className="relative mx-auto grid max-w-7xl overflow-hidden rounded-[32px] bg-vinho-700 text-white lg:grid-cols-[1.2fr_0.8fr]">
        <div className="relative z-10 p-10 sm:p-14">
          <Selo claro>Onde estamos</Selo>
          <h2 className="titulo-serif mt-4 text-[36px] font-semibold leading-tight sm:text-[48px]">Comece seu acompanhamento</h2>
          <a href={CONSULTORIO.mapa} target="_blank" rel="noreferrer" className="group mt-5 flex max-w-md items-start gap-3 rounded-2xl bg-white/10 p-4 transition hover:bg-white/15">
            <MapPin className="mt-0.5 size-5 shrink-0" />
            <span>
              <span className="block text-lg font-semibold text-white">{CONSULTORIO.endereco}</span>
              <span className="block text-white/75">{CONSULTORIO.bairro}</span>
              <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-white underline-offset-4 group-hover:underline">Ver no mapa<ArrowRight className="size-4" /></span>
            </span>
          </a>
          <p className="mt-4 text-white/70">Atendimento particular, com hora marcada.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <BotaoAgendar claro />
            <Link to="/o-app" className="inline-flex h-14 items-center rounded-full border border-white/25 px-7 font-semibold text-white transition hover:bg-white/10">Conhecer o app</Link>
          </div>
        </div>
        <div className="relative hidden min-h-[360px] lg:block">
          <img src="/marca/retrato.webp" alt="" loading="lazy" className="absolute inset-0 size-full object-cover object-[center_20%]" />
          <div className="absolute inset-0 bg-gradient-to-r from-vinho-700 via-vinho-700/30 to-transparent" />
        </div>
      </motion.div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="overflow-x-clip">
      <Cabecalho />
      <main>
        <Hero />
        <Problemas />
        <Sobre />
        <Metodo />
        <Planos />
        <SecaoApp />
        <Diferenciais />
        <Depoimentos />
        <Duvidas />
        <Localizacao />
      </main>
      <Rodape />
      <BotaoWhats />
    </div>
  );
}
