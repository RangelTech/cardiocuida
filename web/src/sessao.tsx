import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { api } from "./api";
import { Carregando } from "./ui";

export interface Usuario {
  id: string;
  nome: string;
  papel: "medica" | "secretaria" | "equipe" | "paciente";
  login: string;
  paciente_id: string | null;
  plano: string | null;
  plano_inicio: string | null;
}

interface Ctx {
  usuario: Usuario | null;
  pronto: boolean;
  definir: (u: Usuario | null) => void;
  sair: () => Promise<void>;
  recarregar: () => Promise<void>;
}
const SessaoCtx = createContext<Ctx>({ usuario: null, pronto: false, definir: () => {}, sair: async () => {}, recarregar: async () => {} });

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [pronto, setPronto] = useState(false);
  const recarregar = useCallback(async () => {
    try { setUsuario((await api.get<{ usuario: Usuario | null }>("/api/eu")).usuario); } catch { setUsuario(null); } finally { setPronto(true); }
  }, []);
  useEffect(() => { void recarregar(); }, [recarregar]);
  const sair = useCallback(async () => {
    await api.post("/api/sair").catch(() => {});
    setUsuario(null);
  }, []);
  return <SessaoCtx.Provider value={{ usuario, pronto, definir: setUsuario, sair, recarregar }}>{children}</SessaoCtx.Provider>;
}

export const useSessao = () => useContext(SessaoCtx);
export const destinoDe = (u: Usuario) => (u.papel === "paciente" ? "/app" : "/painel");

export function Protegido({ papel, children }: { papel: "paciente" | "equipe"; children: ReactNode }) {
  const { usuario, pronto } = useSessao();
  const loc = useLocation();
  if (!pronto) return <Carregando className="min-h-screen" />;
  if (!usuario) return <Navigate to={`/entrar?volta=${encodeURIComponent(loc.pathname)}`} replace />;
  const ehPaciente = usuario.papel === "paciente";
  if (papel === "paciente" && !ehPaciente) return <Navigate to="/painel" replace />;
  if (papel === "equipe" && ehPaciente) return <Navigate to="/app" replace />;
  return <>{children}</>;
}
