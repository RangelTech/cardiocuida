import { ArrowLeft, Bell, CalendarPlus, Check, FileUp, FlaskConical, Link2, MessageCircle, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { api, classePa, classeImc, dataCurta, dataHora, dataLonga, idade, imc, num, PLANO, progressoPlano, relativo, somarDias, useBusca } from "../api";
import { BarrasSemana, GraficoMedida, GraficoPa, LegendaPa, type PontoPa } from "../graficos";
import { TIPO_CONSULTA } from "../paciente/Consultas";
import { CATEGORIA, TabelaResultados, situacao, type Exame, type Resultado } from "../paciente/Exames";
import { TIPO_DOC, type Documento } from "../paciente/Receitas";
import { Abas, Area, Aviso, Botao, Campo, Cartao, Carregando, Delta, Escolha, Modal, Pilula, Progresso, Selo, Vazio, cx, useToast } from "../ui";
import { NovaConsulta, STATUS_E } from "./Agenda";
import { Avatar, REGRA, SeloGravidade, linkConvite, useClinico, whatsConvite } from "./comum";

interface Pac {
  id: string; nome: string; nascimento: string | null; sexo: string | null; celular: string | null; email: string | null; altura_cm: number | null;
  plano: string | null; plano_inicio: string | null; objetivos: string[]; meta_pas: number; meta_pad: number; meta_peso: number | null; meta_cintura: number | null;
  meta_ldl: number | null; meta_aerobico_min: number; observacoes: string | null; ativo: boolean; login: string | null; ultimo_acesso: string | null; ativou: boolean; convite_pendente: boolean;
}
interface Atv { id: string; titulo: string; detalhe: string | null; tipo: string; minutos: number | null; dias: number[] }
interface Ficha {
  paciente: Pac; consultas: { id: string; inicio: string; duracao_min: number; tipo: string; status: string; observacao: string | null }[]; documentos: Documento[];
  restrito?: boolean;
  pa?: (PontoPa & { id: string; sintoma: string | null })[]; medidas?: { id: string; peso: number | null; cintura: number | null; medido_em: string }[];
  exames?: Exame[]; atividades?: { semana: string; atividades: Atv[]; feitas: { atividade_id: string; dia: string }[] }; historico_aerobico?: { semana: string; minutos: number }[];
  alertas?: { id: string; regra: string; gravidade: string; detalhe: string; criado_em: string; resolvido_em: string | null }[];
  linha?: { tipo: string; titulo: string; detalhe: string | null; em: string }[]; acessos?: { acao: string; alvo: string; em: string; nome: string | null }[]; hoje?: string;
}
const ACAO: Record<string, string> = { abriu_ficha: "Abriu a ficha", abriu_arquivo: "Abriu um arquivo", editou_paciente: "Editou o cadastro", enviou_documento: "Enviou documento", atualizou_exame: "Atualizou exame", anexou_exame: "Anexou exame", enviou_exame: "Paciente enviou exame", gerou_convite: "Gerou convite", enviou_lembrete: "Enviou lembrete", cadastrou_paciente: "Cadastrou", exportou_dados: "Paciente baixou os dados" };
const LETRAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const TIPO_ATV: Record<string, string> = { aerobico: "Aeróbico", forca: "Força", habito: "Hábito" };

// ---------- Exame: digitar resultados e comentar ----------
function EditarExame({ exame, onFechar, onSalvo }: { exame: Exame | null; onFechar: () => void; onSalvo: () => void }) {
  type Linha = { analito: string; valor: string; unidade: string; ref_min: string; ref_max: string };
  const vazio: Linha = { analito: "", valor: "", unidade: "", ref_min: "", ref_max: "" };
  const de = (r: Resultado): Linha => ({ analito: r.analito, valor: String(r.valor).replace(".", ","), unidade: r.unidade ?? "", ref_min: r.ref_min == null ? "" : String(r.ref_min).replace(".", ","), ref_max: r.ref_max == null ? "" : String(r.ref_max).replace(".", ",") });
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [comentario, setComentario] = useState("");
  const [atual, setAtual] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const toast = useToast();
  if (exame && atual !== exame.id) {
    setAtual(exame.id);
    setLinhas(exame.resultados.length ? exame.resultados.map(de) : [{ ...vazio }]);
    setComentario(exame.comentario ?? "");
  }
  const n = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!exame) return;
    const res = linhas.filter((l) => l.analito.trim() && l.valor.trim());
    if (res.some((l) => Number.isNaN(n(l.valor)))) return setErro("Há um valor que não é número.");
    setSalvando(true); setErro(null);
    try {
      await api.patch(`/api/e/exames/${exame.id}`, { visto: true, comentario: comentario.trim() || null, resultados: res.map((l) => ({ analito: l.analito.trim(), valor: n(l.valor)!, unidade: l.unidade.trim(), ref_min: n(l.ref_min), ref_max: n(l.ref_max) })) });
      toast(comentario.trim() && comentario !== exame.comentario ? "Salvo. O paciente foi avisado do comentário." : "Exame salvo.");
      onSalvo(); onFechar();
    } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  const muda = (i: number, k: keyof Linha, v: string) => setLinhas(linhas.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  return (
    <Modal aberto={!!exame} onFechar={onFechar} titulo={exame ? `${exame.titulo} · ${dataCurta(exame.data)}` : ""} largura="max-w-3xl">
      {exame && (
        <form onSubmit={salvar} className="space-y-5">
          {exame.arquivo_id && (
            <a href={`/api/arquivos/${exame.arquivo_id}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border border-linha bg-creme px-4 py-3 hover:border-vinho-300">
              <FlaskConical className="size-5 text-vinho-700" /><span className="flex-1 font-medium">{exame.arquivo_nome ?? "Arquivo do exame"}</span><span className="text-sm font-semibold text-vinho-700">Abrir em nova aba</span>
            </a>
          )}
          <div>
            <p className="mb-2 font-semibold">Resultados <span className="text-sm font-normal text-suave">(a Dra. digita: não há leitura automática)</span></p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead><tr className="text-left text-xs text-suave"><th className="pb-1.5 font-medium">Exame</th><th className="pb-1.5 font-medium">Valor</th><th className="pb-1.5 font-medium">Unidade</th><th className="pb-1.5 font-medium">Ref. mín</th><th className="pb-1.5 font-medium">Ref. máx</th><th /></tr></thead>
                <tbody>
                  {linhas.map((l, i) => (
                    <tr key={i}>
                      {(["analito", "valor", "unidade", "ref_min", "ref_max"] as const).map((k) => (
                        <td key={k} className="py-1 pr-1.5"><input value={l[k]} onChange={(e) => muda(i, k, e.target.value)} inputMode={k === "analito" || k === "unidade" ? "text" : "decimal"} aria-label={k} className={cx("h-10 w-full rounded-xl border border-linha bg-white px-3 focus:border-vinho-400 focus:outline-none focus:ring-2 focus:ring-vinho-100", k === "analito" ? "min-w-[150px]" : "max-w-[96px]")} /></td>
                      ))}
                      <td><button type="button" onClick={() => setLinhas(linhas.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-full text-apagado hover:bg-perigo-fundo hover:text-perigo" aria-label="Remover linha"><X className="size-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" onClick={() => setLinhas([...linhas, { ...vazio }])} className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-vinho-700"><Plus className="size-4" />Adicionar linha</button>
          </div>
          <Area rotulo="Comentário para o paciente" rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Ex.: Colesterol melhorou bastante. Vamos manter a dose." ajuda="O paciente recebe um aviso no app quando há comentário novo." />
          {erro && <Aviso tom="perigo">{erro}</Aviso>}
          <div className="flex justify-end gap-2"><Botao type="button" variante="fantasma" onClick={onFechar}>Cancelar</Botao><Botao type="submit" carregando={salvando} icone={<Save className="size-4" />}>Salvar e marcar como visto</Botao></div>
        </form>
      )}
    </Modal>
  );
}

// ---------- Metas ----------
function EditarMetas({ p, aberto, onFechar, onSalvo }: { p: Pac; aberto: boolean; onFechar: () => void; onSalvo: () => void }) {
  const [f, setF] = useState({ meta_pas: String(p.meta_pas), meta_pad: String(p.meta_pad), meta_peso: p.meta_peso == null ? "" : String(p.meta_peso), meta_cintura: p.meta_cintura == null ? "" : String(p.meta_cintura), meta_ldl: p.meta_ldl == null ? "" : String(p.meta_ldl), meta_aerobico_min: String(p.meta_aerobico_min), observacoes: p.observacoes ?? "", plano: p.plano ?? "", plano_inicio: p.plano_inicio ?? "", objetivos: p.objetivos.join(", ") });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const n = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : null);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true); setErro(null);
    try {
      await api.patch(`/api/e/pacientes/${p.id}`, { meta_pas: n(f.meta_pas) ?? 130, meta_pad: n(f.meta_pad) ?? 80, meta_peso: n(f.meta_peso), meta_cintura: n(f.meta_cintura), meta_ldl: n(f.meta_ldl), meta_aerobico_min: n(f.meta_aerobico_min) ?? 150, observacoes: f.observacoes || null, plano: f.plano || null, plano_inicio: f.plano_inicio || null, objetivos: f.objetivos.split(",").map((x) => x.trim()).filter((x) => x.length >= 2) });
      onSalvo(); onFechar();
    } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Plano e metas" lateral>
      <form onSubmit={salvar} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Escolha rotulo="Plano" value={f.plano} onChange={set("plano")}><option value="anual">Anual</option><option value="semestral">Semestral</option><option value="">Sem plano</option></Escolha>
          <Campo rotulo="Início" type="date" value={f.plano_inicio} onChange={set("plano_inicio")} />
        </div>
        <Campo rotulo="Objetivos (separados por vírgula)" value={f.objetivos} onChange={set("objetivos")} />
        <p className="pt-2 text-sm font-semibold">Metas</p>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="PA sistólica até" inputMode="numeric" value={f.meta_pas} onChange={set("meta_pas")} />
          <Campo rotulo="PA diastólica até" inputMode="numeric" value={f.meta_pad} onChange={set("meta_pad")} />
          <Campo rotulo="Peso alvo (kg)" inputMode="decimal" value={f.meta_peso} onChange={set("meta_peso")} />
          <Campo rotulo="Cintura alvo (cm)" inputMode="decimal" value={f.meta_cintura} onChange={set("meta_cintura")} />
          <Campo rotulo="LDL alvo (mg/dL)" inputMode="numeric" value={f.meta_ldl} onChange={set("meta_ldl")} />
          <Campo rotulo="Aeróbico (min/semana)" inputMode="numeric" value={f.meta_aerobico_min} onChange={set("meta_aerobico_min")} />
        </div>
        <Area rotulo="Observações internas (o paciente não vê)" rows={4} value={f.observacoes} onChange={set("observacoes")} />
        {erro && <Aviso tom="perigo">{erro}</Aviso>}
        <Botao type="submit" className="w-full" carregando={salvando}>Salvar</Botao>
      </form>
    </Modal>
  );
}

// ---------- Atividade ----------
function EditarAtividade({ pacienteId, atv, aberto, onFechar, onSalvo }: { pacienteId: string; atv: Atv | null; aberto: boolean; onFechar: () => void; onSalvo: () => void }) {
  const [f, setF] = useState({ titulo: "", detalhe: "", tipo: "aerobico", minutos: "30", dias: [1, 3, 5] as number[] });
  const [atual, setAtual] = useState<string | null | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const chave = aberto ? (atv?.id ?? null) : undefined;
  if (chave !== atual) {
    setAtual(chave);
    if (atv) setF({ titulo: atv.titulo, detalhe: atv.detalhe ?? "", tipo: atv.tipo, minutos: atv.minutos ? String(atv.minutos) : "", dias: atv.dias });
    else setF({ titulo: "", detalhe: "", tipo: "aerobico", minutos: "30", dias: [1, 3, 5] });
  }
  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true); setErro(null);
    const corpo = { titulo: f.titulo, detalhe: f.detalhe || null, tipo: f.tipo, minutos: f.minutos ? Number(f.minutos) : null, dias: f.dias };
    try {
      if (atv) await api.patch(`/api/e/atividades/${atv.id}`, corpo); else await api.post(`/api/e/pacientes/${pacienteId}/atividades`, corpo);
      onSalvo(); onFechar();
    } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={atv ? "Editar atividade" : "Nova atividade"}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Atividade" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder="Ex.: Caminhada leve" required />
        <Campo rotulo="Orientação (opcional)" value={f.detalhe} onChange={(e) => setF({ ...f, detalhe: e.target.value })} placeholder="Ex.: ritmo em que ainda dá para conversar" />
        <div className="grid grid-cols-2 gap-3">
          <Escolha rotulo="Tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{Object.entries(TIPO_ATV).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Escolha>
          <Campo rotulo="Minutos" inputMode="numeric" value={f.minutos} onChange={(e) => setF({ ...f, minutos: e.target.value.replace(/\D/g, "") })} />
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-suave">Dias da semana</p>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button key={d} type="button" onClick={() => setF({ ...f, dias: f.dias.includes(d) ? f.dias.filter((x) => x !== d) : [...f.dias, d] })} aria-pressed={f.dias.includes(d)} className={cx("grid size-10 place-items-center rounded-full border text-sm font-semibold transition", f.dias.includes(d) ? "border-vinho-600 bg-vinho-600 text-white" : "border-linha bg-white hover:border-vinho-300")}>{LETRAS[d]}</button>
            ))}
          </div>
        </div>
        {erro && <Aviso tom="perigo">{erro}</Aviso>}
        <Botao type="submit" className="w-full" carregando={salvando}>Salvar</Botao>
      </form>
    </Modal>
  );
}

// ---------- Ficha ----------
export default function Ficha() {
  const { id } = useParams();
  const { dados, recarregar } = useBusca<Ficha>(`/api/e/pacientes/${id}`);
  const { clinico } = useClinico();
  const [q, setQ] = useSearchParams();
  const aba = q.get("aba") ?? "resumo";
  const [periodo, setPeriodo] = useState(90);
  const [exameAberto, setExameAberto] = useState<Exame | null>(null);
  const [metas, setMetas] = useState(false);
  const [consulta, setConsulta] = useState(false);
  const [atv, setAtv] = useState<{ aberto: boolean; a: Atv | null }>({ aberto: false, a: null });
  const [convite, setConvite] = useState<string | null>(null);
  const toast = useToast();

  const corte = useMemo(() => new Date(Date.now() - periodo * 86400e3).toISOString(), [periodo]);
  const pa = useMemo(() => (dados?.pa ?? []).filter((x) => x.medido_em >= corte), [dados, corte]);
  const medidas = useMemo(() => (dados?.medidas ?? []).filter((x) => x.medido_em >= corte), [dados, corte]);

  if (!dados) return <Carregando />;
  const p = dados.paciente;
  const prog = progressoPlano(p.plano, p.plano_inicio);
  const pa7 = (dados.pa ?? []).filter((x) => Date.now() - new Date(x.medido_em).getTime() < 7 * 86400e3);
  const m7 = pa7.length ? { pas: Math.round(pa7.reduce((s, x) => s + x.pas, 0) / pa7.length), pad: Math.round(pa7.reduce((s, x) => s + x.pad, 0) / pa7.length) } : null;
  const pesos = (dados.medidas ?? []).filter((x) => x.peso != null);
  const cints = (dados.medidas ?? []).filter((x) => x.cintura != null);
  const pesoAtual = pesos.at(-1)?.peso ?? null;
  const imcAtual = imc(pesoAtual, p.altura_cm);
  const alertasAbertos = (dados.alertas ?? []).filter((a) => !a.resolvido_em);
  const examesPend = (dados.exames ?? []).filter((e) => !e.visto_em).length;
  const ultimoLab = (dados.exames ?? []).find((e) => e.resultados.length);
  const proxima = dados.consultas.find((k) => k.inicio > new Date().toISOString() && ["agendada", "confirmada"].includes(k.status));
  const dentro = pa.length ? Math.round((100 * pa.filter((x) => x.pas <= p.meta_pas && x.pad <= p.meta_pad).length) / pa.length) : null;

  async function gerarConvite() {
    try { const r = await api.post<{ convite: string }>(`/api/e/pacientes/${p.id}/convite`); setConvite(r.convite); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }
  async function lembrete() {
    try { await api.post(`/api/e/pacientes/${p.id}/lembrete`, {}); toast("Lembrete enviado ao app do paciente."); } catch (x) { toast((x as Error).message, "erro"); }
  }
  async function resolver(ids: string[]) {
    try { await api.post("/api/e/alertas/resolver", { ids }); toast("Alerta resolvido."); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }
  async function arquivarAtv(a: Atv) {
    if (!confirm(`Tirar "${a.titulo}" do plano do paciente?`)) return;
    try { await api.patch(`/api/e/atividades/${a.id}`, { ativo: false }); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }

  const abas = [
    { id: "resumo", nome: "Resumo" },
    ...(clinico ? [{ id: "pressao", nome: "Pressão" }, { id: "medidas", nome: "Medidas" }, { id: "exames", nome: <>Exames{examesPend ? <span className="num ml-1.5 rounded-full bg-magenta px-1.5 text-[11px] text-white">{examesPend}</span> : null}</> }] : []),
    { id: "documentos", nome: "Documentos" },
    ...(clinico ? [{ id: "atividades", nome: "Atividades" }] : []),
    { id: "consultas", nome: "Consultas" },
    ...(clinico ? [{ id: "linha", nome: "Linha do tempo" }, { id: "acessos", nome: "Acessos" }] : []),
  ];
  const Periodos = () => <div className="flex gap-1.5">{[30, 90, 180, 365].map((d) => <Pilula key={d} ativo={periodo === d} onClick={() => setPeriodo(d)}>{d === 365 ? "1 ano" : d === 180 ? "6 meses" : `${d} dias`}</Pilula>)}</div>;

  return (
    <div>
      <Link to="/painel/pacientes" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-suave hover:text-vinho-700"><ArrowLeft className="size-4" />Pacientes</Link>

      <Cartao className="mb-6 p-6">
        <div className="flex flex-wrap items-start gap-5">
          <Avatar nome={p.nome} tamanho="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[26px] font-bold tracking-tight">{p.nome}</h1>
              {!p.ativou ? <Selo tom="info">{p.convite_pendente ? "Convite enviado" : "Sem acesso ao app"}</Selo> : <Selo tom="ok">Usa o app</Selo>}
              {alertasAbertos.map((a) => <SeloGravidade key={a.id} g={a.gravidade} />)}
            </div>
            <p className="mt-1 text-suave">{[idade(p.nascimento) ? `${idade(p.nascimento)} anos` : null, p.sexo === "F" ? "feminino" : p.sexo === "M" ? "masculino" : null, p.celular, p.email].filter(Boolean).join(" · ")}</p>
            {p.objetivos.length > 0 && <div className="mt-2.5 flex flex-wrap gap-1.5">{p.objetivos.map((o) => <Selo key={o} tom="marca">{o}</Selo>)}</div>}
          </div>
          <div className="flex flex-wrap gap-2">
            {clinico && <Link to={`/painel/documentos/enviar?paciente=${p.id}`}><Botao tamanho="sm" icone={<FileUp className="size-4" />}>Enviar documento</Botao></Link>}
            <Botao tamanho="sm" variante="secundario" icone={<CalendarPlus className="size-4" />} onClick={() => setConsulta(true)}>Agendar</Botao>
            {p.ativou ? <Botao tamanho="sm" variante="secundario" icone={<Bell className="size-4" />} onClick={lembrete}>Lembrete</Botao> : <Botao tamanho="sm" variante="secundario" icone={<Link2 className="size-4" />} onClick={gerarConvite}>Gerar convite</Botao>}
          </div>
        </div>
        {p.plano && prog && (
          <div className="mt-5 grid gap-4 border-t border-linha pt-5 sm:grid-cols-[1fr_auto]">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-sm"><span className="font-semibold">{PLANO[p.plano]} · mês {prog.mes} de {prog.total}</span><span className="text-suave">início {p.plano_inicio ? dataCurta(p.plano_inicio) : "—"}</span></div>
              <Progresso valor={prog.pct} />
            </div>
            {clinico && <button onClick={() => setMetas(true)} className="flex items-center gap-1.5 self-end text-sm font-semibold text-vinho-700 hover:underline"><Pencil className="size-4" />Plano e metas</button>}
          </div>
        )}
      </Cartao>

      <Abas className="mb-6 max-w-full overflow-x-auto" valor={aba} onChange={(v) => setQ(v === "resumo" ? {} : { aba: v })} opcoes={abas} />

      {aba === "resumo" && (
        <div className="space-y-6">
          {clinico && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Cartao className="p-5"><p className="text-sm text-suave">PA média 7 dias</p><p className={cx("num mt-1 text-[26px] font-bold", m7 && (m7.pas > p.meta_pas || m7.pad > p.meta_pad) && "text-atencao")}>{m7 ? `${m7.pas}/${m7.pad}` : "—"}</p><p className="text-sm text-suave">{m7 ? classePa(m7.pas, m7.pad).nome : "sem registros"} · meta {p.meta_pas}/{p.meta_pad}</p></Cartao>
              <Cartao className="p-5"><p className="text-sm text-suave">Peso</p><p className="num mt-1 text-[26px] font-bold">{num(pesoAtual)}<span className="text-base font-medium text-suave"> kg</span></p><p className="text-sm"><Delta valor={pesos.length > 1 ? pesoAtual! - pesos[0]!.peso! : null} unidade=" kg" /> <span className="text-suave">no acompanhamento</span></p></Cartao>
              <Cartao className="p-5"><p className="text-sm text-suave">IMC</p><p className="num mt-1 text-[26px] font-bold">{imcAtual ? num(imcAtual) : "—"}</p><p className="text-sm text-suave">{imcAtual ? classeImc(imcAtual) : "informe a altura"}</p></Cartao>
              <Cartao className="p-5"><p className="text-sm text-suave">Cintura</p><p className="num mt-1 text-[26px] font-bold">{num(cints.at(-1)?.cintura, 0)}<span className="text-base font-medium text-suave"> cm</span></p><p className="text-sm"><Delta valor={cints.length > 1 ? cints.at(-1)!.cintura! - cints[0]!.cintura! : null} unidade=" cm" casas={0} /> <span className="text-suave">no acompanhamento</span></p></Cartao>
            </div>
          )}
          {clinico && alertasAbertos.length > 0 && (
            <Cartao className="divide-y divide-linha border-atencao/30">
              {alertasAbertos.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <SeloGravidade g={a.gravidade} />
                  <div className="min-w-0 flex-1"><p className="font-semibold">{REGRA[a.regra] ?? a.regra}</p><p className="text-sm text-suave">{a.detalhe} · {relativo(a.criado_em)}</p></div>
                  <Botao tamanho="sm" variante="secundario" icone={<Check className="size-4" />} onClick={() => resolver([a.id])}>Resolver</Botao>
                </div>
              ))}
            </Cartao>
          )}
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            {clinico && (
              <Cartao className="p-6">
                <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Pressão · 30 dias</p><button onClick={() => setQ({ aba: "pressao" })} className="text-sm font-semibold text-vinho-700 hover:underline">Detalhar</button></div>
                <GraficoPa dados={(dados.pa ?? []).filter((x) => Date.now() - new Date(x.medido_em).getTime() < 30 * 86400e3)} metaPas={p.meta_pas} metaPad={p.meta_pad} altura={230} />
              </Cartao>
            )}
            <div className="space-y-6">
              <Cartao className="p-6">
                <p className="text-sm text-suave">Próxima consulta</p>
                {proxima ? <><p className="mt-1 text-lg font-semibold">{dataLonga(proxima.inicio)}</p><p className="text-sm text-suave">{TIPO_CONSULTA[proxima.tipo]} · <span className={proxima.status === "confirmada" ? "text-ok" : "text-atencao"}>{STATUS_E[proxima.status]?.nome}</span></p></> : <p className="mt-1 text-suave">Nenhuma agendada. <button onClick={() => setConsulta(true)} className="font-semibold text-vinho-700">Agendar</button></p>}
              </Cartao>
              {clinico && ultimoLab && (
                <Cartao className="p-6">
                  <div className="flex items-center justify-between"><p className="text-sm text-suave">Último laboratório · {dataCurta(ultimoLab.data)}</p><button onClick={() => setQ({ aba: "exames" })} className="text-sm font-semibold text-vinho-700">Ver</button></div>
                  <div className="mt-2 space-y-1.5">{ultimoLab.resultados.slice(0, 5).map((r) => { const s = situacao(r); return <div key={r.id} className="flex justify-between text-sm"><span>{r.analito}</span><span className={cx("num font-semibold", s && s !== "ok" && "text-atencao")}>{r.valor.toLocaleString("pt-BR")} <span className="font-normal text-suave">{r.unidade}</span></span></div>; })}</div>
                </Cartao>
              )}
              <Cartao className="p-6">
                <p className="text-sm text-suave">Acesso ao app</p>
                <p className="mt-1 font-medium">{p.login ?? "—"}</p>
                <p className="text-sm text-suave">{p.ativou ? `Último acesso ${relativo(p.ultimo_acesso)}` : p.convite_pendente ? "Convite enviado, ainda não ativou" : "Sem acesso"}</p>
                {p.observacoes && clinico && <p className="mt-4 rounded-2xl bg-creme px-4 py-3 text-sm"><span className="mb-0.5 block text-xs font-semibold uppercase tracking-wider text-suave">Observações internas</span>{p.observacoes}</p>}
              </Cartao>
            </div>
          </div>
        </div>
      )}

      {aba === "pressao" && (
        <Cartao className="p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="font-semibold">Pressão arterial</p><Periodos /></div>
          <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div><p className="text-sm text-suave">Medidas</p><p className="num text-xl font-bold">{pa.length}</p></div>
            <div><p className="text-sm text-suave">Média</p><p className="num text-xl font-bold">{pa.length ? `${Math.round(pa.reduce((s, x) => s + x.pas, 0) / pa.length)}/${Math.round(pa.reduce((s, x) => s + x.pad, 0) / pa.length)}` : "—"}</p></div>
            <div><p className="text-sm text-suave">Na meta</p><p className={cx("num text-xl font-bold", dentro != null && (dentro >= 70 ? "text-ok" : "text-atencao"))}>{dentro != null ? `${dentro}%` : "—"}</p></div>
            <div><p className="text-sm text-suave">Com sintoma</p><p className="num text-xl font-bold">{pa.filter((x) => x.momento === "sintoma").length}</p></div>
          </div>
          <GraficoPa dados={pa} metaPas={p.meta_pas} metaPad={p.meta_pad} altura={320} />
          <div className="mt-2"><LegendaPa /></div>
          <div className="mt-6 max-h-[420px] overflow-y-auto rounded-2xl border border-linha">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-creme"><tr className="text-left text-xs uppercase tracking-wider text-suave"><th className="px-4 py-2.5">Quando</th><th className="px-4 py-2.5">PA</th><th className="px-4 py-2.5">Pulso</th><th className="px-4 py-2.5">Momento</th><th className="px-4 py-2.5">Classificação</th></tr></thead>
              <tbody className="divide-y divide-linha">
                {[...pa].reverse().map((x) => { const c = classePa(x.pas, x.pad); return (
                  <tr key={x.id}><td className="px-4 py-2.5 text-suave">{dataHora(x.medido_em)}</td><td className={cx("num px-4 py-2.5 font-semibold", (x.pas > p.meta_pas || x.pad > p.meta_pad) && "text-atencao")}>{x.pas}/{x.pad}</td><td className="num px-4 py-2.5">{x.pulso ?? "—"}</td><td className="px-4 py-2.5">{x.momento === "sintoma" ? <Selo tom="perigo">{x.sintoma || "sintoma"}</Selo> : x.momento === "manha" ? "Manhã" : x.momento === "noite" ? "Noite" : "Tarde"}</td><td className="px-4 py-2.5"><Selo tom={c.tom === "ok" ? "ok" : c.tom === "perigo" ? "perigo" : "atencao"}>{c.nome}</Selo></td></tr>
                ); })}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}

      {aba === "medidas" && (
        <div className="space-y-6">
          <div className="flex justify-end"><Periodos /></div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Cartao className="p-6"><p className="font-semibold">Peso {p.meta_peso ? <span className="text-sm font-normal text-suave">· alvo {num(p.meta_peso)} kg</span> : null}</p><div className="mt-3"><GraficoMedida dados={medidas} campo="peso" meta={p.meta_peso} unidade="kg" altura={260} /></div></Cartao>
            <Cartao className="p-6"><p className="font-semibold">Cintura {p.meta_cintura ? <span className="text-sm font-normal text-suave">· alvo {num(p.meta_cintura, 0)} cm</span> : null}</p><div className="mt-3"><GraficoMedida dados={medidas} campo="cintura" meta={p.meta_cintura} unidade="cm" altura={260} /></div></Cartao>
          </div>
          <Cartao className="divide-y divide-linha">
            {[...medidas].reverse().slice(0, 30).map((m) => <div key={m.id} className="flex justify-between px-5 py-3 text-sm"><span className="text-suave">{dataHora(m.medido_em)}</span><span className="num font-semibold">{[m.peso != null ? `${num(m.peso)} kg` : null, m.cintura != null ? `${num(m.cintura, 0)} cm` : null].filter(Boolean).join(" · ")}</span></div>)}
            {medidas.length === 0 && <p className="p-5 text-suave">Sem medidas no período.</p>}
          </Cartao>
        </div>
      )}

      {aba === "exames" && (
        <div className="space-y-3">
          {(dados.exames ?? []).length === 0 && <Cartao><Vazio icone={<FlaskConical className="size-8" />} titulo="Nenhum exame" /></Cartao>}
          {(dados.exames ?? []).map((e) => (
            <Cartao key={e.id} className="p-5">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">{e.titulo}{!e.visto_em && <Selo tom="atencao">Novo</Selo>}{e.comentario && <Selo tom="marca">Comentado</Selo>}</p>
                  <p className="text-sm text-suave">{CATEGORIA[e.categoria]} · {dataLonga(e.data)} · {e.enviado_por === "paciente" ? `enviado pelo paciente ${relativo(e.criado_em)}` : "anexado pela equipe"}</p>
                </div>
                <Botao tamanho="sm" variante={e.visto_em ? "secundario" : "primario"} icone={<Pencil className="size-4" />} onClick={() => setExameAberto(e)}>{e.resultados.length ? "Editar" : "Digitar resultados"}</Botao>
              </div>
              {e.resultados.length > 0 && <div className="mt-3 border-t border-linha pt-1"><TabelaResultados resultados={e.resultados} /></div>}
              {e.comentario && <p className="mt-3 rounded-2xl bg-creme px-4 py-3 text-sm">“{e.comentario}”</p>}
            </Cartao>
          ))}
        </div>
      )}

      {aba === "documentos" && (
        <div>
          <div className="mb-4 flex justify-end"><Link to={`/painel/documentos/enviar?paciente=${p.id}`}><Botao icone={<FileUp className="size-4" />}>Enviar documento</Botao></Link></div>
          <Cartao className="divide-y divide-linha">
            {dados.documentos.length === 0 && <Vazio titulo="Nenhum documento enviado" />}
            {dados.documentos.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{d.titulo}</p>
                  <p className="text-sm text-suave">{TIPO_DOC[d.tipo]} · {dataCurta(d.data)}{d.validade ? ` · válido até ${dataCurta(d.validade)}` : ""}</p>
                </div>
                {d.assinatura_icp ? <Selo tom="ok">ICP-Brasil</Selo> : <Selo>sem assinatura ICP</Selo>}
                {d.lido_em ? <Selo tom="ok">Lido {relativo(d.lido_em)}</Selo> : <Selo tom="atencao">Não lido</Selo>}
                {d.arquivo_id && <a href={`/api/arquivos/${d.arquivo_id}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-vinho-700 hover:underline">PDF</a>}
              </div>
            ))}
          </Cartao>
        </div>
      )}

      {aba === "atividades" && dados.atividades && (
        <div className="space-y-6">
          <Cartao className="p-0">
            <div className="flex items-center justify-between px-5 py-4"><p className="font-semibold">Plano de atividades</p><Botao tamanho="sm" icone={<Plus className="size-4" />} onClick={() => setAtv({ aberto: true, a: null })}>Adicionar</Botao></div>
            <div className="divide-y divide-linha border-t border-linha">
              {dados.atividades.atividades.length === 0 && <p className="p-5 text-suave">Nenhuma atividade. Adicione o que foi combinado na consulta.</p>}
              {dados.atividades.atividades.map((a) => {
                const feitas = dados.atividades!.feitas.filter((f) => f.atividade_id === a.id).length;
                const semanaDias = Array.from({ length: 7 }, (_, i) => somarDias(dados.atividades!.semana, i));
                return (
                  <div key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{a.titulo} <span className="text-sm font-normal text-suave">· {TIPO_ATV[a.tipo]}{a.minutos ? ` · ${a.minutos} min` : ""}</span></p>
                      {a.detalhe && <p className="text-sm text-suave">{a.detalhe}</p>}
                    </div>
                    <div className="flex gap-1" aria-label="Semana atual">
                      {semanaDias.map((d) => {
                        const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
                        const prev = a.dias.includes(dow), feito = dados.atividades!.feitas.some((f) => f.atividade_id === a.id && f.dia === d);
                        return <span key={d} title={dataCurta(d)} className={cx("grid size-7 place-items-center rounded-full text-[11px] font-semibold", feito ? "bg-ok text-white" : prev ? "border border-vinho-200 text-vinho-700" : "text-apagado")}>{LETRAS[dow]}</span>;
                      })}
                    </div>
                    <span className="num w-14 text-right text-sm text-suave">{feitas}/{a.dias.length}</span>
                    <div className="flex gap-1">
                      <button onClick={() => setAtv({ aberto: true, a })} className="grid size-9 place-items-center rounded-full text-suave hover:bg-creme-escuro" aria-label="Editar"><Pencil className="size-4" /></button>
                      <button onClick={() => arquivarAtv(a)} className="grid size-9 place-items-center rounded-full text-suave hover:bg-perigo-fundo hover:text-perigo" aria-label="Remover"><Trash2 className="size-4" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Cartao>
          <Cartao className="p-6"><p className="font-semibold">Aeróbico · 12 semanas</p><p className="mb-3 text-sm text-suave">Meta {p.meta_aerobico_min} min/semana</p><BarrasSemana dados={dados.historico_aerobico ?? []} meta={p.meta_aerobico_min} /></Cartao>
        </div>
      )}

      {aba === "consultas" && (
        <div>
          <div className="mb-4 flex justify-end"><Botao icone={<CalendarPlus className="size-4" />} onClick={() => setConsulta(true)}>Agendar</Botao></div>
          <Cartao className="divide-y divide-linha">
            {dados.consultas.length === 0 && <Vazio titulo="Nenhuma consulta" />}
            {[...dados.consultas].reverse().map((k) => (
              <div key={k.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1"><p className="font-semibold">{TIPO_CONSULTA[k.tipo]}</p><p className="text-sm text-suave">{dataLonga(k.inicio)} · {k.duracao_min} min{k.observacao ? ` · ${k.observacao}` : ""}</p></div>
                <Selo tom={STATUS_E[k.status]?.tom}>{STATUS_E[k.status]?.nome}</Selo>
              </div>
            ))}
          </Cartao>
        </div>
      )}

      {aba === "linha" && (
        <Cartao className="p-6">
          <ol className="relative space-y-5 border-l-2 border-linha pl-6">
            {(dados.linha ?? []).map((m, i) => (
              <li key={i} className="relative">
                <span className={cx("absolute -left-[33px] size-4 rounded-full ring-4 ring-papel", m.tipo === "consulta" ? "bg-vinho-600" : m.tipo === "exame" ? "bg-[#c27b17]" : "bg-[#7fae8f]")} />
                <p className="font-semibold">{m.titulo}</p>
                <p className="text-sm text-suave">{dataLonga(m.em)} · {m.tipo}{m.detalhe ? ` · ${m.detalhe}` : ""}</p>
              </li>
            ))}
          </ol>
        </Cartao>
      )}

      {aba === "acessos" && (
        <Cartao className="p-0">
          <p className="px-5 pt-5 font-semibold">Quem acessou os dados deste paciente</p>
          <p className="px-5 pb-4 text-sm text-suave">Registro exigido pela LGPD. Cada abertura de ficha e de arquivo fica gravada.</p>
          <div className="divide-y divide-linha border-t border-linha">
            {(dados.acessos ?? []).map((a, i) => <div key={i} className="flex justify-between gap-3 px-5 py-3 text-sm"><span><span className="font-medium">{a.nome ?? "Paciente"}</span> · {ACAO[a.acao] ?? a.acao}</span><span className="shrink-0 text-suave">{dataHora(a.em)}</span></div>)}
          </div>
        </Cartao>
      )}

      <EditarExame exame={exameAberto} onFechar={() => setExameAberto(null)} onSalvo={() => void recarregar()} />
      {metas && <EditarMetas p={p} aberto={metas} onFechar={() => setMetas(false)} onSalvo={() => { toast("Plano e metas atualizados."); void recarregar(); }} />}
      <EditarAtividade pacienteId={p.id} atv={atv.a} aberto={atv.aberto} onFechar={() => setAtv({ aberto: false, a: null })} onSalvo={() => { toast("Atividades atualizadas. O paciente já vê no app."); void recarregar(); }} />
      <NovaConsulta pacienteId={p.id} aberto={consulta} onFechar={() => setConsulta(false)} onCriada={() => void recarregar()} />
      <Modal aberto={!!convite} onFechar={() => setConvite(null)} titulo="Convite de primeiro acesso">
        {convite && (
          <div className="space-y-4">
            <p className="text-suave">O link vale por 14 dias. Ao abrir, {p.nome.split(" ")[0]} cria a senha e aceita os termos.</p>
            <p className="break-all rounded-2xl bg-creme p-4 font-mono text-sm">{linkConvite(convite)}</p>
            <div className="grid grid-cols-2 gap-3">
              <a href={whatsConvite(p.nome, p.celular, convite)} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#1f8f4e] font-semibold text-white"><MessageCircle className="size-5" />WhatsApp</a>
              <Botao variante="secundario" onClick={async () => { await navigator.clipboard.writeText(linkConvite(convite)); toast("Link copiado."); }}>Copiar link</Botao>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
