/** Vídeos da Dra. (Instagram e YouTube) cadastrados pela equipe no painel: página /videos e faixa na página inicial. */
import { ArrowRight, PlayCircle } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useBusca } from "../api";
import { IconeInstagram, cx } from "../ui";
import { BLOG, BotaoWhats, Cabecalho, Rodape } from "./partes";

export interface VideoSite { id: string; plataforma: "instagram" | "youtube"; codigo: string; url: string; titulo: string; descricao: string | null }

const surgir = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } };
const INSTAGRAM = "https://instagram.com/draclaudinelliaguilar";

/** Post do Instagram incorporado. O próprio Instagram avisa a altura do post (mensagem MEASURE), então vídeo vertical ou horizontal fica sem sobra. */
function EmbedInstagram({ codigo, titulo, className }: { codigo: string; titulo: string; className?: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [altura, setAltura] = useState(660);
  useEffect(() => {
    const ouvir = (e: MessageEvent) => {
      if (!/^https:\/\/www\.instagram\.com$/.test(e.origin) || e.source !== ref.current?.contentWindow) return;
      try {
        const m = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (m?.type === "MEASURE" && typeof m.details?.height === "number" && m.details.height > 200) setAltura(Math.min(m.details.height, 1200));
      } catch { /* mensagem que não é do embed */ }
    };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, []);
  return (
    <div className={cx("overflow-hidden rounded-2xl border border-linha bg-white", className)}>
      <iframe ref={ref} src={`https://www.instagram.com/p/${codigo}/embed/`} title={titulo} loading="lazy" scrolling="no" allowFullScreen style={{ height: altura }} className="block w-full border-0" />
    </div>
  );
}

/** O vídeo incorporado. Instagram em formato vertical (com o rodapé do post); YouTube em 16:9 ou 9:16 (Shorts). */
export function EmbedVideo({ v, className }: { v: Pick<VideoSite, "plataforma" | "codigo" | "url" | "titulo">; className?: string }) {
  if (v.plataforma === "instagram") return <EmbedInstagram codigo={v.codigo} titulo={v.titulo} className={className} />;
  const curto = v.url.includes("/shorts/");
  return (
    <div className={cx("overflow-hidden rounded-2xl bg-tinta", curto ? "aspect-[9/16]" : "aspect-video", className)}>
      <iframe src={`https://www.youtube-nocookie.com/embed/${v.codigo}?rel=0`} title={v.titulo} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen className="size-full border-0" />
    </div>
  );
}

function CartaoVideo({ v, i }: { v: VideoSite; i: number }) {
  return (
    <motion.article {...surgir} transition={{ ...surgir.transition, delay: (i % 3) * 0.06 }} className="flex flex-col">
      <EmbedVideo v={v} />
      <h3 className="mt-4 text-lg font-semibold leading-snug text-tinta">{v.titulo}</h3>
      {v.descricao && <p className="mt-1.5 leading-relaxed text-suave">{v.descricao}</p>}
    </motion.article>
  );
}

/** Faixa na página inicial com os 3 vídeos mais novos. Some se ainda não houver vídeo cadastrado. */
export function FaixaVideos() {
  const { dados } = useBusca<VideoSite[]>("/api/publico/videos?limite=3");
  if (!dados?.length) return null;
  return (
    <section id="videos" className="scroll-mt-20 bg-papel py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <motion.div {...surgir} className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-magenta"><i className="h-px w-6 bg-magenta" />Conteúdos</span>
            <h2 className="titulo-serif mt-4 text-[34px] font-semibold leading-[1.12] text-vinho-800 sm:text-[44px]">Vídeos da Dra. Claudinelli</h2>
            <p className="mt-4 text-lg leading-relaxed text-suave">Orientações sobre coração, emagrecimento e menopausa, do jeito que ela explica no consultório.</p>
          </div>
          <Link to="/videos" className="group inline-flex h-12 items-center gap-2 rounded-full border border-linha bg-white px-6 font-semibold text-vinho-700 transition hover:border-vinho-200 hover:bg-vinho-50">
            Ver todos os vídeos<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </motion.div>
        <div className="mt-12 grid items-start gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {dados.map((v, i) => <CartaoVideo key={v.id} v={v} i={i} />)}
        </div>
      </div>
    </section>
  );
}

export default function Videos() {
  const { dados, erro } = useBusca<VideoSite[]>("/api/publico/videos");
  return (
    <div className="overflow-x-clip">
      <Cabecalho />
      <main className="pb-24 pt-32 sm:pb-28 sm:pt-36">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-magenta"><i className="h-px w-6 bg-magenta" />Conteúdos</span>
            <h1 className="titulo-serif mt-4 text-[38px] font-semibold leading-[1.1] text-vinho-800 sm:text-[52px]">Vídeos da Dra. Claudinelli</h1>
            <p className="mt-4 text-lg leading-relaxed text-suave">Orientações sobre saúde do coração, emagrecimento com segurança e a fase do climatério e da menopausa.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={INSTAGRAM} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full bg-vinho-600 px-6 font-semibold text-white transition hover:bg-vinho-700">
                <IconeInstagram className="size-5" />Seguir no Instagram
              </a>
              <a href={BLOG} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full border border-linha bg-white px-6 font-semibold text-vinho-700 transition hover:border-vinho-200 hover:bg-vinho-50">
                Ler os artigos do blog
              </a>
            </div>
          </div>
          {erro ? <p className="mt-14 text-suave">Não foi possível carregar os vídeos agora. Tente de novo em instantes.</p>
            : !dados ? <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((k) => <div key={k} className="h-[660px] animate-pulse rounded-2xl bg-creme-escuro/60" />)}</div>
            : dados.length === 0 ? (
              <div className="mt-14 flex flex-col items-center rounded-cartao border border-linha bg-papel px-6 py-16 text-center">
                <PlayCircle className="size-10 text-vinho-300" />
                <p className="mt-4 text-lg font-semibold">Os vídeos chegam em breve</p>
                <p className="mt-1 text-suave">Enquanto isso, acompanhe a Dra. no Instagram.</p>
              </div>
            ) : (
              <div className="mt-14 grid items-start gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {dados.map((v, i) => <CartaoVideo key={v.id} v={v} i={i} />)}
              </div>
            )}
        </div>
      </main>
      <Rodape />
      <BotaoWhats />
    </div>
  );
}
