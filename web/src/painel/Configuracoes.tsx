import { Save, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { api, relativo, useBusca } from "../api";
import { Abas, Aviso, Botao, Campo, Cartao, Carregando, Escolha, Modal, Selo, useToast } from "../ui";
import { Cabecalho } from "./comum";

interface Limiares { pa_pas: number; pa_pad: number; urg_pas: number; urg_pad: number; ganho_kg: number; ganho_dias: number; sem_registro_dias: number }
interface Config { medica: string; especialidade: string; crm: string; rqe: string; cidade: string; endereco: string; telefone: string; whatsapp: string; instagram: string; site: string; horarios: string; mapa_url: string; limiares: Limiares }
interface Membro { id: string; nome: string; login: string; papel: string; ativo: boolean; ultimo_acesso: string | null }
const PAPEL: Record<string, string> = { medica: "Médica", secretaria: "Secretária", equipe: "Equipe clínica" };

export default function Configuracoes() {
  const [aba, setAba] = useState<"clinica" | "alertas" | "equipe">("clinica");
  const { dados } = useBusca<Config>("/api/e/config");
  const { dados: equipe, recarregar: recEquipe } = useBusca<Membro[]>("/api/e/equipe");
  const [cfg, setCfg] = useState<Config | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  const [m, setM] = useState({ nome: "", login: "", papel: "secretaria", senha: "" });
  const toast = useToast();
  useEffect(() => { if (dados) setCfg(dados); }, [dados]);

  if (!cfg) return <Carregando />;
  const set = (k: keyof Omit<Config, "limiares">) => (e: { target: { value: string } }) => setCfg({ ...cfg, [k]: e.target.value });
  const setL = (k: keyof Limiares) => (e: { target: { value: string } }) => setCfg({ ...cfg, limiares: { ...cfg.limiares, [k]: Number(e.target.value.replace(",", ".")) || 0 } });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true); setErro(null);
    try {
      const { medica, especialidade, crm, rqe, cidade, endereco, telefone, whatsapp, instagram, site, horarios, mapa_url, limiares } = cfg!;
      setCfg(await api.put<Config>("/api/e/config", { medica, especialidade, crm, rqe, cidade, endereco, telefone, whatsapp, instagram, site, horarios, mapa_url, limiares }));
      toast("Configurações salvas.");
    } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  async function criar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true); setErro(null);
    try { await api.post("/api/e/equipe", m); toast("Acesso criado."); setNovo(false); setM({ nome: "", login: "", papel: "secretaria", senha: "" }); void recEquipe(); } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }

  return (
    <div>
      <Cabecalho titulo="Configurações" />
      <Abas className="mb-6" valor={aba} onChange={(v) => { setAba(v); setErro(null); }} opcoes={[{ id: "clinica", nome: "Consultório" }, { id: "alertas", nome: "Regras de alerta" }, { id: "equipe", nome: "Equipe e acessos" }]} />

      {aba !== "equipe" ? (
        <form onSubmit={salvar} className="max-w-3xl space-y-6">
          {aba === "clinica" ? (
            <Cartao className="space-y-4 p-6">
              <p className="text-sm text-suave">Aparece no app do paciente, na agenda (.ics) e nos relatórios.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo rotulo="Nome" value={cfg.medica} onChange={set("medica")} />
                <Campo rotulo="Especialidade" value={cfg.especialidade} onChange={set("especialidade")} />
                <Campo rotulo="CRM" value={cfg.crm} onChange={set("crm")} />
                <Campo rotulo="RQE" value={cfg.rqe} onChange={set("rqe")} />
                <Campo rotulo="Cidade" value={cfg.cidade} onChange={set("cidade")} />
                <Campo rotulo="Telefone" value={cfg.telefone} onChange={set("telefone")} />
              </div>
              <Campo rotulo="Endereço do consultório" value={cfg.endereco} onChange={set("endereco")} placeholder="Rua, número, sala, bairro" ajuda="Usado em 'Local do atendimento' e no convite da agenda." />
              <Campo rotulo="Link do Google Maps" value={cfg.mapa_url} onChange={set("mapa_url")} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo rotulo="WhatsApp (só números, com DDI)" value={cfg.whatsapp} onChange={set("whatsapp")} />
                <Campo rotulo="Instagram" value={cfg.instagram} onChange={set("instagram")} />
                <Campo rotulo="Site" value={cfg.site} onChange={set("site")} />
                <Campo rotulo="Horários" value={cfg.horarios} onChange={set("horarios")} />
              </div>
            </Cartao>
          ) : (
            <Cartao className="space-y-6 p-6">
              <Aviso titulo="Como os alertas funcionam">Regras fixas, sem inteligência artificial. Quando um registro do paciente bate em uma regra, abre um alerta no painel. O paciente com pressão muito alta ou sintoma vê na hora a orientação de procurar o pronto-socorro ou ligar 192.</Aviso>
              <div>
                <p className="mb-3 font-semibold">Pressão acima do limite <span className="text-sm font-normal text-suave">(2 medidas seguidas)</span></p>
                <div className="grid grid-cols-2 gap-4"><Campo rotulo="Sistólica a partir de" inputMode="numeric" value={cfg.limiares.pa_pas} onChange={setL("pa_pas")} /><Campo rotulo="Diastólica a partir de" inputMode="numeric" value={cfg.limiares.pa_pad} onChange={setL("pa_pad")} /></div>
              </div>
              <div>
                <p className="mb-3 font-semibold">Pressão muito alta <span className="text-sm font-normal text-suave">(1 medida, urgente)</span></p>
                <div className="grid grid-cols-2 gap-4"><Campo rotulo="Sistólica a partir de" inputMode="numeric" value={cfg.limiares.urg_pas} onChange={setL("urg_pas")} /><Campo rotulo="Diastólica a partir de" inputMode="numeric" value={cfg.limiares.urg_pad} onChange={setL("urg_pad")} /></div>
              </div>
              <div>
                <p className="mb-3 font-semibold">Ganho de peso rápido</p>
                <div className="grid grid-cols-2 gap-4"><Campo rotulo="Ganho de (kg)" inputMode="decimal" value={cfg.limiares.ganho_kg} onChange={setL("ganho_kg")} /><Campo rotulo="Em até (dias)" inputMode="numeric" value={cfg.limiares.ganho_dias} onChange={setL("ganho_dias")} /></div>
              </div>
              <div>
                <p className="mb-3 font-semibold">Sem registros</p>
                <div className="grid grid-cols-2 gap-4"><Campo rotulo="Após (dias)" inputMode="numeric" value={cfg.limiares.sem_registro_dias} onChange={setL("sem_registro_dias")} /></div>
              </div>
            </Cartao>
          )}
          {erro && <Aviso tom="perigo">{erro}</Aviso>}
          <Botao type="submit" carregando={salvando} icone={<Save className="size-4" />}>Salvar</Botao>
        </form>
      ) : (
        <div className="max-w-3xl">
          <div className="mb-4 flex justify-end"><Botao icone={<UserPlus className="size-4" />} onClick={() => setNovo(true)}>Novo acesso</Botao></div>
          <Cartao className="divide-y divide-linha p-0">
            {!equipe ? <Carregando /> : equipe.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1"><p className="font-semibold">{u.nome}</p><p className="text-sm text-suave">{u.login} · último acesso {relativo(u.ultimo_acesso)}</p></div>
                <Selo tom={u.papel === "medica" ? "marca" : "neutro"}>{PAPEL[u.papel] ?? u.papel}</Selo>
              </div>
            ))}
          </Cartao>
          <p className="mt-4 text-sm text-suave">A secretária vê cadastro, agenda, convites e documentos. Não vê pressão, peso, exames nem alertas.</p>
          <Modal aberto={novo} onFechar={() => setNovo(false)} titulo="Novo acesso da equipe">
            <form onSubmit={criar} className="space-y-4">
              <Campo rotulo="Nome" value={m.nome} onChange={(e) => setM({ ...m, nome: e.target.value })} />
              <Campo rotulo="E-mail (login)" type="email" value={m.login} onChange={(e) => setM({ ...m, login: e.target.value })} />
              <Escolha rotulo="Perfil" value={m.papel} onChange={(e) => setM({ ...m, papel: e.target.value })}><option value="secretaria">Secretária</option><option value="equipe">Equipe clínica (vê dados clínicos)</option></Escolha>
              <Campo rotulo="Senha inicial" type="password" value={m.senha} onChange={(e) => setM({ ...m, senha: e.target.value })} ajuda="Pelo menos 8 caracteres, com letras e números." />
              {erro && <Aviso tom="perigo">{erro}</Aviso>}
              <Botao type="submit" className="w-full" carregando={salvando}>Criar acesso</Botao>
            </form>
          </Modal>
        </div>
      )}
    </div>
  );
}
