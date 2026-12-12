import { Check, Copy, LayoutGrid, List, MessageCircle, Plus, Search, UserPlus } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api, classePa, dataCurta, idade, num, PLANO, relativo, useBusca } from "../api";
import { Aviso, Botao, Campo, Cartao, Carregando, Escolha, Modal, Pilula, Selo, Vazio, cx } from "../ui";
import { Avatar, Cabecalho, linkConvite, useClinico, whatsConvite } from "./comum";

export interface LinhaPaciente {
  id: string; nome: string; nascimento: string | null; sexo: string | null; celular: string | null; email: string | null; plano: string | null; plano_inicio: string | null;
  objetivos: string[]; ativo: boolean; meta_pas: number; meta_pad: number; meta_aerobico_min: number; altura_cm: number | null;
  ativou: boolean; convite_pendente: boolean; ultimo_acesso: string | null;
  pas: number | null; pad: number | null; pa_n: number | null; peso: number | null; peso_30: number | null; cintura: number | null; cintura_30: number | null;
  aerobico_semana: number | null; ultimo_envio: string | null; alertas: number | null; exames_pendentes: number | null; proxima_consulta: string | null;
}
const FILTROS = [
  { id: "todos", nome: "Todos" }, { id: "fora", nome: "PA acima da meta" }, { id: "alerta", nome: "Com alerta" },
  { id: "sem", nome: "Sem registro há 7+ dias" }, { id: "exame", nome: "Exame para ver" }, { id: "convite", nome: "Sem acesso ao app" },
] as const;
type Filtro = (typeof FILTROS)[number]["id"];

function semRegistro(p: LinhaPaciente) {
  return !p.ultimo_envio || Date.now() - new Date(p.ultimo_envio).getTime() > 7 * 86400e3;
}

function NovoPaciente({ aberto, onFechar, onCriado }: { aberto: boolean; onFechar: () => void; onCriado: () => void }) {
  const [f, setF] = useState({ nome: "", celular: "", email: "", nascimento: "", sexo: "", plano: "anual", plano_inicio: new Date().toISOString().slice(0, 10), altura_cm: "" });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [feito, setFeito] = useState<{ convite: string; login: string; nome: string; celular: string } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true); setErro(null);
    try {
      const r = await api.post<{ convite: string; login: string }>("/api/e/pacientes", {
        nome: f.nome, celular: f.celular || null, email: f.email || null, nascimento: f.nascimento || null, sexo: f.sexo || null,
        plano: f.plano || null, plano_inicio: f.plano_inicio || null, altura_cm: f.altura_cm ? Number(f.altura_cm.replace(",", ".")) : null,
      });
      setFeito({ ...r, nome: f.nome, celular: f.celular });
      onCriado();
    } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  function fechar() {
    setFeito(null); setErro(null); setCopiado(false);
    setF({ ...f, nome: "", celular: "", email: "", nascimento: "", altura_cm: "" });
    onFechar();
  }

  return (
    <Modal aberto={aberto} onFechar={fechar} titulo={feito ? "Paciente cadastrado" : "Novo paciente"} lateral>
      {feito ? (
        <div className="space-y-5">
          <Aviso tom="ok" titulo={`${feito.nome.split(" ")[0]} já pode entrar no app.`}>Envie o link abaixo. A pessoa cria a própria senha e aceita os termos. O link vale por 14 dias.</Aviso>
          <div className="rounded-2xl border border-linha bg-creme p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-suave">Link de primeiro acesso</p>
            <p className="mt-1 break-all font-mono text-sm">{linkConvite(feito.convite)}</p>
            <p className="mt-2 text-sm text-suave">Login: <span className="font-medium text-tinta">{feito.login}</span></p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <a href={whatsConvite(feito.nome, feito.celular, feito.convite)} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#1f8f4e] font-semibold text-white hover:brightness-110"><MessageCircle className="size-5" />WhatsApp</a>
            <Botao variante="secundario" icone={copiado ? <Check className="size-5" /> : <Copy className="size-5" />} onClick={async () => { await navigator.clipboard.writeText(linkConvite(feito.convite)); setCopiado(true); }}>{copiado ? "Copiado" : "Copiar link"}</Botao>
          </div>
          <Botao variante="fantasma" className="w-full" onClick={fechar}>Concluir</Botao>
        </div>
      ) : (
        <form onSubmit={salvar} className="space-y-4">
          <Campo rotulo="Nome completo" value={f.nome} onChange={set("nome")} required autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Celular" inputMode="tel" placeholder="(62) 9…" value={f.celular} onChange={set("celular")} />
            <Campo rotulo="E-mail" type="email" value={f.email} onChange={set("email")} />
          </div>
          <p className="-mt-2 text-xs text-suave">O e-mail (ou o celular) vira o login do paciente.</p>
          <div className="grid grid-cols-3 gap-3">
            <Campo rotulo="Nascimento" type="date" value={f.nascimento} onChange={set("nascimento")} />
            <Escolha rotulo="Sexo" value={f.sexo} onChange={set("sexo")}><option value="">—</option><option value="F">Feminino</option><option value="M">Masculino</option></Escolha>
            <Campo rotulo="Altura (cm)" inputMode="decimal" value={f.altura_cm} onChange={set("altura_cm")} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Escolha rotulo="Plano" value={f.plano} onChange={set("plano")}><option value="anual">Anual</option><option value="semestral">Semestral</option><option value="">Sem plano</option></Escolha>
            <Campo rotulo="Início" type="date" value={f.plano_inicio} onChange={set("plano_inicio")} />
          </div>
          {erro && <Aviso tom="perigo">{erro}</Aviso>}
          <Botao type="submit" className="w-full" tamanho="lg" carregando={salvando} icone={<UserPlus className="size-5" />}>Cadastrar e gerar convite</Botao>
        </form>
      )}
    </Modal>
  );
}

export default function Pacientes() {
  const { dados, recarregar } = useBusca<LinhaPaciente[]>("/api/e/pacientes");
  const { clinico } = useClinico();
  const [q, setQ] = useSearchParams();
  const nav = useNavigate();
  const [busca, setBusca] = useState("");
  const [plano, setPlano] = useState("");
  const [modo, setModo] = useState<"lista" | "cartoes">("lista");
  const [ordem, setOrdem] = useState<"nome" | "pa" | "envio">("nome");
  const filtro = (q.get("filtro") ?? "todos") as Filtro;

  const contagem = useMemo(() => {
    const l = (dados ?? []).filter((p) => p.ativo);
    return {
      todos: l.length,
      fora: l.filter((p) => p.pas != null && (p.pas > p.meta_pas || p.pad! > p.meta_pad)).length,
      alerta: l.filter((p) => (p.alertas ?? 0) > 0).length,
      sem: l.filter((p) => p.ativou && semRegistro(p)).length,
      exame: l.filter((p) => (p.exames_pendentes ?? 0) > 0).length,
      convite: l.filter((p) => !p.ativou).length,
    } as Record<Filtro, number>;
  }, [dados]);

  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    return (dados ?? [])
      .filter((p) => p.ativo)
      .filter((p) => !t || p.nome.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").includes(t) || (p.celular ?? "").replace(/\D/g, "").includes(t.replace(/\D/g, "") || "§") || (p.email ?? "").includes(t))
      .filter((p) => !plano || p.plano === plano)
      .filter((p) => {
        switch (filtro) {
          case "fora": return p.pas != null && (p.pas > p.meta_pas || p.pad! > p.meta_pad);
          case "alerta": return (p.alertas ?? 0) > 0;
          case "sem": return p.ativou && semRegistro(p);
          case "exame": return (p.exames_pendentes ?? 0) > 0;
          case "convite": return !p.ativou;
          default: return true;
        }
      })
      .sort((a, b) => ordem === "pa" ? (b.pas ?? 0) - (a.pas ?? 0) : ordem === "envio" ? (a.ultimo_envio ?? "").localeCompare(b.ultimo_envio ?? "") : a.nome.localeCompare(b.nome));
  }, [dados, busca, plano, filtro, ordem]);

  if (!dados) return <Carregando />;
  const filtrosVisiveis = clinico ? FILTROS : FILTROS.filter((f) => f.id === "todos" || f.id === "convite");

  return (
    <div>
      <Cabecalho titulo="Pacientes" subtitulo={`${contagem.todos} em acompanhamento`} acoes={<Botao icone={<Plus className="size-4" />} onClick={() => setQ({ ...Object.fromEntries(q), novo: "1" })}>Novo paciente</Botao>} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-apagado" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, celular ou e-mail" className="h-11 w-full rounded-full border border-linha bg-white pl-11 pr-4 focus:border-vinho-400 focus:outline-none focus:ring-4 focus:ring-vinho-100" aria-label="Buscar paciente" />
        </label>
        <select value={plano} onChange={(e) => setPlano(e.target.value)} className="h-11 rounded-full border border-linha bg-white px-4 text-[15px] focus:outline-none focus:ring-4 focus:ring-vinho-100" aria-label="Plano">
          <option value="">Todos os planos</option><option value="anual">Anual</option><option value="semestral">Semestral</option>
        </select>
        {clinico && (
          <select value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)} className="h-11 rounded-full border border-linha bg-white px-4 text-[15px] focus:outline-none focus:ring-4 focus:ring-vinho-100" aria-label="Ordenar">
            <option value="nome">Ordem: nome</option><option value="pa">Ordem: maior PA</option><option value="envio">Ordem: envio mais antigo</option>
          </select>
        )}
        <div className="flex rounded-full border border-linha bg-white p-1">
          <button onClick={() => setModo("lista")} className={cx("grid size-9 place-items-center rounded-full", modo === "lista" && "bg-vinho-50 text-vinho-700")} aria-label="Ver em lista"><List className="size-4" /></button>
          <button onClick={() => setModo("cartoes")} className={cx("grid size-9 place-items-center rounded-full", modo === "cartoes" && "bg-vinho-50 text-vinho-700")} aria-label="Ver em cartões"><LayoutGrid className="size-4" /></button>
        </div>
      </div>
      <div className="mb-5 flex gap-1.5 overflow-x-auto pb-1">
        {filtrosVisiveis.map((f) => (
          <Pilula key={f.id} ativo={filtro === f.id} onClick={() => setQ(f.id === "todos" ? {} : { filtro: f.id })}>{f.nome} <span className="num ml-1 opacity-60">{contagem[f.id]}</span></Pilula>
        ))}
      </div>

      {lista.length === 0 ? <Cartao><Vazio titulo="Ninguém por aqui" texto="Ajuste a busca ou os filtros." /></Cartao> : modo === "lista" ? (
        <Cartao className="overflow-x-auto p-0">
          <table className="w-full min-w-[860px] text-[15px]">
            <thead>
              <tr className="border-b border-linha text-left text-xs font-semibold uppercase tracking-wider text-suave">
                <th className="px-5 py-3">Paciente</th>
                {clinico && <th className="px-3 py-3">PA 7 dias</th>}
                {clinico && <th className="px-3 py-3">Peso (30d)</th>}
                {clinico && <th className="px-3 py-3">Aeróbico</th>}
                <th className="px-3 py-3">Último envio</th>
                <th className="px-3 py-3">Próxima consulta</th>
                <th className="px-5 py-3 text-right">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linha">
              {lista.map((p) => {
                const fora = p.pas != null && (p.pas > p.meta_pas || p.pad! > p.meta_pad);
                const dPeso = p.peso != null && p.peso_30 != null ? p.peso - p.peso_30 : null;
                return (
                  <tr key={p.id} onClick={() => nav(`/painel/pacientes/${p.id}`)} className="cursor-pointer transition hover:bg-creme/60">
                    <td className="px-5 py-3.5">
                      <Link to={`/painel/pacientes/${p.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-3">
                        <Avatar nome={p.nome} />
                        <span className="min-w-0"><span className="block truncate font-semibold">{p.nome}</span><span className="text-sm text-suave">{[idade(p.nascimento) ? `${idade(p.nascimento)} anos` : null, p.plano ? PLANO[p.plano]?.replace("Plano ", "") : null].filter(Boolean).join(" · ")}</span></span>
                      </Link>
                    </td>
                    {clinico && <td className="px-3 py-3.5">{p.pas != null ? <span className={cx("num font-semibold", fora && "text-atencao")}>{p.pas}/{p.pad}</span> : <span className="text-apagado">—</span>}<span className="block text-xs text-suave">{p.pas != null ? classePa(p.pas, p.pad!).nome : `meta ${p.meta_pas}/${p.meta_pad}`}</span></td>}
                    {clinico && <td className="px-3 py-3.5"><span className="num">{num(p.peso)}</span>{dPeso != null && <span className={cx("num ml-1.5 text-sm", dPeso > 0.4 ? "text-atencao" : dPeso < -0.4 ? "text-ok" : "text-suave")}>{dPeso > 0 ? "+" : ""}{num(dPeso)}</span>}</td>}
                    {clinico && <td className="px-3 py-3.5"><span className="num">{p.aerobico_semana ?? 0}</span><span className="text-sm text-suave">/{p.meta_aerobico_min} min</span></td>}
                    <td className={cx("px-3 py-3.5 text-sm", p.ativou && semRegistro(p) ? "font-medium text-atencao" : "text-suave")}>{p.ultimo_envio ? relativo(p.ultimo_envio) : "—"}</td>
                    <td className="px-3 py-3.5 text-sm text-suave">{p.proxima_consulta ? dataCurta(p.proxima_consulta) : "—"}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {!p.ativou && <Selo tom="info">{p.convite_pendente ? "Convite enviado" : "Sem acesso"}</Selo>}
                        {(p.alertas ?? 0) > 0 && <Selo tom="perigo">{p.alertas} alerta{p.alertas! > 1 ? "s" : ""}</Selo>}
                        {(p.exames_pendentes ?? 0) > 0 && <Selo tom="atencao">exame novo</Selo>}
                        {p.ativou && !(p.alertas ?? 0) && !(p.exames_pendentes ?? 0) && <Selo tom="ok">em dia</Selo>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Cartao>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map((p) => {
            const fora = p.pas != null && (p.pas > p.meta_pas || p.pad! > p.meta_pad);
            return (
              <Link key={p.id} to={`/painel/pacientes/${p.id}`}>
                <Cartao className="h-full p-5 transition hover:-translate-y-0.5 hover:shadow-alta">
                  <div className="flex items-center gap-3">
                    <Avatar nome={p.nome} />
                    <div className="min-w-0 flex-1"><p className="truncate font-semibold">{p.nome}</p><p className="text-sm text-suave">{p.plano ? PLANO[p.plano] : "Sem plano"}</p></div>
                    {(p.alertas ?? 0) > 0 && <Selo tom="perigo">{p.alertas}</Selo>}
                  </div>
                  {clinico ? (
                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-linha pt-4 text-center">
                      <div><p className="text-xs text-suave">PA</p><p className={cx("num font-semibold", fora && "text-atencao")}>{p.pas != null ? `${p.pas}/${p.pad}` : "—"}</p></div>
                      <div><p className="text-xs text-suave">Peso</p><p className="num font-semibold">{num(p.peso)}</p></div>
                      <div><p className="text-xs text-suave">Aeróbico</p><p className="num font-semibold">{p.aerobico_semana ?? 0}′</p></div>
                    </div>
                  ) : <p className="mt-4 text-sm text-suave">{p.celular ?? p.email}</p>}
                  <p className="mt-3 text-xs text-suave">Último envio: {p.ultimo_envio ? relativo(p.ultimo_envio) : "nunca"}</p>
                </Cartao>
              </Link>
            );
          })}
        </div>
      )}
      <NovoPaciente aberto={q.get("novo") === "1"} onFechar={() => { const n = new URLSearchParams(q); n.delete("novo"); setQ(n); }} onCriado={() => void recarregar()} />
    </div>
  );
}
