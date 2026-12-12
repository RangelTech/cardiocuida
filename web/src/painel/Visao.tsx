import { Activity, ArrowRight, Bell, CalendarDays, FileUp, FlaskConical, Users } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { dataCurta, diaSemana, hora, relativo, useBusca } from "../api";
import { BarrasDia, DistribuicaoPa } from "../graficos";
import { useSessao } from "../sessao";
import { Botao, Cartao, Carregando, Kpi, Progresso, Vazio } from "../ui";
import { TIPO_CONSULTA } from "../paciente/Consultas";
import { Avatar, Cabecalho, REGRA, SeloGravidade } from "./comum";

interface Visao {
  ativos: { n: number; app: number };
  consultas7: { id: string; inicio: string; tipo: string; status: string; paciente_id: string; nome: string }[];
  restrito?: boolean;
  foraMeta?: number; comMedia?: number; classes?: Record<string, number>; examesNovos?: number; semRegistro?: number;
  alertas?: { id: string; regra: string; gravidade: string; detalhe: string; criado_em: string; paciente_id: string; nome: string }[];
  porDia?: { dia: string; pa: number; medidas: number }[];
  adesao?: { plano: string; pacientes: number; pct: number | null }[];
  pesoCarteira?: { semana: string; variacao: number; n: number }[];
}
const PLANO_NOME: Record<string, string> = { semestral: "Semestral", anual: "Anual", "sem plano": "Sem plano" };

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default function Visao() {
  const { usuario } = useSessao();
  const { dados } = useBusca<Visao>("/api/e/visao");
  const nav = useNavigate();
  if (!dados) return <Carregando />;
  const primeiro = usuario?.papel === "medica" ? `Dra. ${usuario.nome.replace(/^Dra?\.\s*/, "").split(" ")[0]}` : usuario?.nome.split(" ")[0];
  const envios7 = (dados.porDia ?? []).slice(-7).reduce((s, d) => s + d.pa + d.medidas, 0);

  return (
    <div>
      <Cabecalho
        titulo={`${saudacao()}, ${primeiro}`}
        subtitulo={<span className="inline-block first-letter:uppercase">{diaSemana(new Date())}, {new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</span>}
        acoes={<>
          <Link to="/painel/documentos/enviar"><Botao icone={<FileUp className="size-4" />}>Enviar receita</Botao></Link>
          <Link to="/painel/pacientes?novo=1"><Botao variante="secundario" icone={<Users className="size-4" />}>Novo paciente</Botao></Link>
        </>}
      />

      {dados.restrito ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Kpi rotulo="Pacientes ativos" valor={dados.ativos.n} detalhe={`${dados.ativos.app} usando o app`} icone={<Users className="size-5" />} />
          <Kpi rotulo="Consultas em 7 dias" valor={dados.consultas7.length} icone={<CalendarDays className="size-5" />} onClick={() => nav("/painel/agenda")} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 [&>*]:min-w-0">
          <Kpi rotulo="Pacientes ativos" valor={dados.ativos.n} detalhe={`${dados.ativos.app} usando o app`} icone={<Users className="size-5" />} onClick={() => nav("/painel/pacientes")} />
          <Kpi rotulo="PA acima da meta (7 dias)" valor={dados.foraMeta ?? 0} detalhe={`de ${dados.comMedia ?? 0} com registros`} tom={(dados.foraMeta ?? 0) > 0 ? "atencao" : "ok"} icone={<Activity className="size-5" />} onClick={() => nav("/painel/pacientes?filtro=fora")} />
          <Kpi rotulo="Alertas abertos" valor={dados.alertas?.length ?? 0} detalhe={`${dados.semRegistro ?? 0} sem registrar`} tom={dados.alertas?.some((a) => a.gravidade === "urgente") ? "perigo" : (dados.alertas?.length ?? 0) > 0 ? "atencao" : "ok"} icone={<Bell className="size-5" />} onClick={() => nav("/painel/alertas")} />
          <Kpi rotulo="Exames para ver" valor={dados.examesNovos ?? 0} detalhe="enviados pelos pacientes" tom={(dados.examesNovos ?? 0) > 0 ? "atencao" : undefined} icone={<FlaskConical className="size-5" />} onClick={() => nav("/painel/exames")} />
        </div>
      )}

      <div className="mt-6 grid gap-6 [&>*]:min-w-0 xl:grid-cols-[1.35fr_1fr]">
        {!dados.restrito && (
          <Cartao className="p-0">
            <div className="flex items-center justify-between gap-4 px-6 pb-3 pt-5">
              <div><p className="font-semibold">Precisa da sua atenção</p><p className="text-sm text-suave">Regras fixas: nada é decidido automaticamente.</p></div>
              <Link to="/painel/alertas" className="flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-vinho-700 hover:underline">Ver todos<ArrowRight className="size-4" /></Link>
            </div>
            {dados.alertas?.length ? (
              <ul className="divide-y divide-linha border-t border-linha">
                {dados.alertas.slice(0, 6).map((a) => (
                  <li key={a.id}>
                    <Link to={`/painel/pacientes/${a.paciente_id}`} className="flex items-center gap-4 px-6 py-3.5 transition hover:bg-creme/60">
                      <Avatar nome={a.nome} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2"><span className="truncate font-semibold">{a.nome}</span><SeloGravidade g={a.gravidade} /></p>
                        <p className="truncate text-sm text-suave">{REGRA[a.regra] ?? a.regra} · {a.detalhe}</p>
                      </div>
                      <span className="hidden shrink-0 text-sm text-apagado sm:block">{relativo(a.criado_em)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <Vazio titulo="Nenhum alerta aberto" texto="Todos os pacientes dentro do combinado." />}
          </Cartao>
        )}

        <Cartao className="p-0">
          <div className="flex items-center justify-between gap-4 px-6 pb-3 pt-5">
            <p className="font-semibold">Próximos 7 dias</p>
            <Link to="/painel/agenda" className="flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-vinho-700 hover:underline">Agenda<ArrowRight className="size-4" /></Link>
          </div>
          {dados.consultas7.length ? (
            <ul className="divide-y divide-linha border-t border-linha">
              {dados.consultas7.map((k) => (
                <li key={k.id}>
                  <Link to={`/painel/pacientes/${k.paciente_id}`} className="flex items-center gap-4 px-6 py-3 hover:bg-creme/60">
                    <div className="w-14 shrink-0 text-center"><p className="text-xs first-letter:uppercase text-suave">{diaSemana(k.inicio).slice(0, 3)}</p><p className="num font-semibold">{hora(k.inicio)}</p></div>
                    <div className="min-w-0 flex-1"><p className="truncate font-medium">{k.nome}</p><p className="text-sm text-suave">{TIPO_CONSULTA[k.tipo]} · {dataCurta(k.inicio)}</p></div>
                    <span className={`size-2.5 shrink-0 rounded-full ${k.status === "confirmada" ? "bg-ok" : "bg-atencao"}`} title={k.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Vazio titulo="Agenda livre" texto="Nenhuma consulta nos próximos 7 dias." />}
        </Cartao>
      </div>

      {!dados.restrito && (
        <>
          <div className="mt-6 grid gap-6 [&>*]:min-w-0 lg:grid-cols-2">
            <Cartao className="p-6">
              <div className="flex items-baseline justify-between"><p className="font-semibold">Envios dos pacientes</p><p className="text-sm text-suave"><span className="num font-semibold text-tinta">{envios7}</span> nos últimos 7 dias</p></div>
              <p className="mb-3 text-sm text-suave">Pressões e medidas por dia (30 dias)</p>
              <BarrasDia dados={dados.porDia ?? []} />
            </Cartao>
            <Cartao className="p-6">
              <p className="font-semibold">Pressão da carteira</p>
              <p className="mb-5 text-sm text-suave">Média dos últimos 7 dias por paciente · Diretrizes Brasileiras 2020</p>
              <DistribuicaoPa classes={dados.classes ?? {}} />
            </Cartao>
          </div>
          <div className="mt-6 grid gap-6 [&>*]:min-w-0 lg:grid-cols-[1.4fr_1fr]">
            <Cartao className="p-6">
              <p className="font-semibold">Evolução média de peso</p>
              <p className="mb-3 text-sm text-suave">Variação desde o início do acompanhamento, por semana (kg)</p>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={dados.pesoCarteira ?? []} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                  <defs><linearGradient id="gPeso" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3e7c59" stopOpacity={0.05} /><stop offset="100%" stopColor="#3e7c59" stopOpacity={0.3} /></linearGradient></defs>
                  <CartesianGrid stroke="#eee6d6" vertical={false} />
                  <XAxis dataKey="semana" tickFormatter={(s) => dataCurta(s)} tick={{ fontSize: 12, fill: "#8a7d72" }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis tick={{ fontSize: 12, fill: "#8a7d72" }} axisLine={false} tickLine={false} width={48} tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}`} />
                  <Tooltip formatter={(v) => [`${Number(v) > 0 ? "+" : ""}${Number(v).toLocaleString("pt-BR")} kg`, "Variação média"]} labelFormatter={(s) => `Semana de ${dataCurta(String(s))}`} contentStyle={{ borderRadius: 12, border: "1px solid #e3dccb" }} />
                  <Area type="monotone" dataKey="variacao" stroke="#3e7c59" strokeWidth={2.2} fill="url(#gPeso)" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </Cartao>
            <Cartao className="p-6">
              <p className="font-semibold">Adesão ao aeróbico</p>
              <p className="mb-5 text-sm text-suave">Esta semana, por plano (minutos feitos ÷ meta)</p>
              <div className="space-y-5">
                {(dados.adesao ?? []).map((a) => (
                  <div key={a.plano}>
                    <div className="mb-1.5 flex items-baseline justify-between"><span className="font-medium">{PLANO_NOME[a.plano] ?? a.plano} <span className="text-sm text-suave">· {a.pacientes} pacientes</span></span><span className="num font-semibold">{a.pct ?? 0}%</span></div>
                    <Progresso valor={Math.min(a.pct ?? 0, 100)} cor={(a.pct ?? 0) >= 70 ? "bg-ok" : "bg-vinho-600"} />
                  </div>
                ))}
              </div>
              <p className="mt-5 text-xs text-suave">A semana começa na segunda; o número sobe até domingo.</p>
            </Cartao>
          </div>
        </>
      )}
    </div>
  );
}
