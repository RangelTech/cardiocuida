/** Vídeos do site: a equipe cola o link do Instagram ou do YouTube e o vídeo aparece na página /videos e na página inicial. */
import { Clapperboard, Eye, EyeOff, ExternalLink, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, dataCurta, useBusca } from "../api";
import { EmbedVideo, type VideoSite } from "../site/videos";
import { Area, Aviso, Botao, Campo, Cartao, Carregando, Selo, Vazio, useToast } from "../ui";
import { Cabecalho } from "./comum";

type VideoE = VideoSite & { publicado: boolean; criado_em: string };

export default function VideosPainel() {
  const { dados, recarregar } = useBusca<VideoE[]>("/api/e/videos");
  const [url, setUrl] = useState("");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const toast = useToast();

  async function publicar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await api.post("/api/e/videos", { url, titulo, descricao: descricao || null });
      setUrl(""); setTitulo(""); setDescricao("");
      toast("Publicado no site.");
      void recarregar();
    } catch (x) { setErro((x as Error).message); } finally { setEnviando(false); }
  }

  async function alternar(v: VideoE) {
    try { await api.patch(`/api/e/videos/${v.id}`, { publicado: !v.publicado }); toast(v.publicado ? "Oculto do site." : "De volta no site."); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }

  async function remover(v: VideoE) {
    if (!confirm(`Remover "${v.titulo}" do site?`)) return;
    try { await api.del(`/api/e/videos/${v.id}`); toast("Removido do site."); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }

  return (
    <div>
      <Cabecalho titulo="Vídeos e posts do site" subtitulo="Cole o link de um reel, vídeo ou carrossel do Instagram (ou de um vídeo do YouTube) e ele aparece no site da Dra." acoes={<a href="/videos" target="_blank" rel="noreferrer"><Botao variante="secundario" icone={<ExternalLink className="size-4" />}>Ver no site</Botao></a>} />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Cartao className="h-fit p-6 lg:sticky lg:top-8">
          <form onSubmit={publicar} className="space-y-4">
            <p className="font-semibold">Publicar no site</p>
            <Campo rotulo="Link do Instagram ou do YouTube" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.instagram.com/reel/..." required ajuda="No Instagram: toque nos três pontinhos do reel ou do carrossel e em Copiar link." />
            <Campo rotulo="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Pressão alta na menopausa" required maxLength={120} />
            <Area rotulo="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Uma ou duas frases sobre o conteúdo" maxLength={400} />
            {erro && <Aviso tom="perigo">{erro}</Aviso>}
            <Botao type="submit" carregando={enviando} className="w-full">Publicar no site</Botao>
          </form>
        </Cartao>
        <div>
          {!dados ? <Carregando /> : dados.length === 0 ? (
            <Cartao className="p-6"><Vazio icone={<Clapperboard className="size-8" />} titulo="Nada publicado ainda" texto="O primeiro link publicado já aparece no site." /></Cartao>
          ) : (
            <div className="grid items-start gap-5 sm:grid-cols-2">
              {dados.map((v) => (
                <Cartao key={v.id} className="flex flex-col gap-3 p-3">
                  <EmbedVideo v={v} className={v.publicado ? "" : "opacity-50"} />
                  <div className="px-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold leading-snug">{v.titulo}</p>
                      {v.publicado ? <Selo tom="ok">No site</Selo> : <Selo>Oculto</Selo>}
                    </div>
                    <p className="mt-0.5 text-sm text-suave">{v.plataforma === "instagram" ? "Instagram" : "YouTube"} · {dataCurta(v.criado_em)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 px-1 pb-1">
                    <Botao variante="secundario" tamanho="sm" onClick={() => alternar(v)} icone={v.publicado ? <EyeOff className="size-4" /> : <Eye className="size-4" />}>{v.publicado ? "Ocultar" : "Mostrar"}</Botao>
                    <Botao variante="secundario" tamanho="sm" onClick={() => remover(v)} icone={<Trash2 className="size-4" />}>Remover</Botao>
                  </div>
                </Cartao>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
