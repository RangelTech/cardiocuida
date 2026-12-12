import { Bell, ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router";
import { api, relativo, useBusca } from "../api";
import { Cartao, Carregando, Vazio, cx } from "../ui";

interface Notificacao { id: string; titulo: string; corpo: string | null; link: string | null; criado_em: string; lida_em: string | null }

export default function Notificacoes() {
  const { dados } = useBusca<Notificacao[]>("/api/p/notificacoes");
  // Ao abrir a tela, marca tudo como lido (o destaque continua visível nesta visita).
  useEffect(() => { if (dados?.some((n) => !n.lida_em)) void api.post("/api/p/notificacoes/lidas"); }, [dados]);
  if (!dados) return <Carregando />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="titulo-serif text-[32px] font-semibold leading-tight">Avisos</h1>
        <p className="mt-1 text-suave">Receitas novas, comentários e lembretes.</p>
      </div>
      {dados.length === 0 ? <Vazio icone={<Bell className="size-8" />} titulo="Nenhum aviso" texto="Quando a Dra. enviar algo, avisamos aqui." /> : (
        <Cartao className="divide-y divide-linha">
          {dados.map((n) => {
            const conteudo = (
              <>
                <span className={cx("mt-2 size-2.5 shrink-0 rounded-full", n.lida_em ? "bg-transparent" : "bg-magenta")} />
                <span className="min-w-0 flex-1">
                  <span className={cx("block", !n.lida_em && "font-semibold")}>{n.titulo}</span>
                  {n.corpo && <span className="mt-0.5 block text-[15px] leading-relaxed text-suave">{n.corpo}</span>}
                  <span className="mt-1 block text-xs text-apagado">{relativo(n.criado_em)}</span>
                </span>
                {n.link && <ChevronRight className="mt-1 size-5 shrink-0 text-apagado" />}
              </>
            );
            return n.link ? (
              <Link key={n.id} to={n.link} className={cx("flex gap-3 px-5 py-4 transition hover:bg-creme/60", !n.lida_em && "bg-vinho-50/40")}>{conteudo}</Link>
            ) : <div key={n.id} className={cx("flex gap-3 px-5 py-4", !n.lida_em && "bg-vinho-50/40")}>{conteudo}</div>;
          })}
        </Cartao>
      )}
    </div>
  );
}
