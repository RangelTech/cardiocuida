import { FlaskConical, ImageIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { dataCurta, relativo, useBusca } from "../api";
import { CATEGORIA } from "../paciente/Exames";
import { Cartao, Carregando, Pilula, Selo, Vazio } from "../ui";
import { Avatar, Cabecalho } from "./comum";

interface ExameE { id: string; categoria: string; titulo: string; data: string; enviado_por: string; visto_em: string | null; comentario: string | null; criado_em: string; arquivo_id: string | null; mime: string | null; paciente_id: string; nome: string; resultados: number }

export default function ExamesRecebidos() {
  const [pend, setPend] = useState(true);
  const { dados } = useBusca<ExameE[]>(`/api/e/exames${pend ? "?pendentes=1" : ""}`);
  return (
    <div>
      <Cabecalho titulo="Exames recebidos" subtitulo="Abra a ficha para digitar os resultados e comentar. O paciente recebe aviso do comentário." />
      <div className="mb-5 flex gap-1.5"><Pilula ativo={pend} onClick={() => setPend(true)}>Para ver</Pilula><Pilula ativo={!pend} onClick={() => setPend(false)}>Todos</Pilula></div>
      {!dados ? <Carregando /> : dados.length === 0 ? <Cartao><Vazio icone={<FlaskConical className="size-8" />} titulo="Tudo visto" texto="Nenhum exame esperando avaliação." /></Cartao> : (
        <Cartao className="divide-y divide-linha p-0">
          {dados.map((e) => (
            <Link key={e.id} to={`/painel/pacientes/${e.paciente_id}?aba=exames`} className="flex flex-wrap items-center gap-4 px-5 py-4 transition hover:bg-creme/60">
              <Avatar nome={e.nome} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{e.nome}</p>
                <p className="flex items-center gap-1.5 text-sm text-suave">{e.categoria === "imagem" ? <ImageIcon className="size-3.5" /> : <FlaskConical className="size-3.5" />}{e.titulo} · {CATEGORIA[e.categoria]} · exame de {dataCurta(e.data)}</p>
              </div>
              <span className="text-sm text-suave">{e.enviado_por === "paciente" ? `enviado ${relativo(e.criado_em)}` : "anexado pela equipe"}</span>
              {!e.visto_em ? <Selo tom="atencao">Para ver</Selo> : e.comentario ? <Selo tom="marca">Comentado</Selo> : <Selo tom="ok">Visto</Selo>}
              {e.resultados > 0 && <Selo>{e.resultados} resultados</Selo>}
            </Link>
          ))}
        </Cartao>
      )}
    </div>
  );
}
