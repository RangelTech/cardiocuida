import { StrictMode, Suspense, lazy, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from "react-router";
import "./estilo.css";
import { ProvedorSessao, Protegido } from "./sessao";
import { Carregando, ProvedorToast } from "./ui";
import { prepararNativo } from "./nativo";
import Home from "./site/Home";
import Videos from "./site/videos";

const OApp = lazy(() => import("./site/OApp"));
const Legal = lazy(() => import("./site/Legal"));
const VideosPainel = lazy(() => import("./painel/Videos"));
const Entrar = lazy(() => import("./acesso/Entrar"));
const Convite = lazy(() => import("./acesso/Convite"));
const Esqueci = lazy(() => import("./acesso/Esqueci"));
const Redefinir = lazy(() => import("./acesso/Redefinir"));
const LayoutPaciente = lazy(() => import("./paciente/Layout"));
const Inicio = lazy(() => import("./paciente/Inicio"));
const Receitas = lazy(() => import("./paciente/Receitas"));
const Exames = lazy(() => import("./paciente/Exames"));
const Registros = lazy(() => import("./paciente/Registros"));
const Atividades = lazy(() => import("./paciente/Atividades"));
const Perfil = lazy(() => import("./paciente/Perfil"));
const Evolucao = lazy(() => import("./paciente/Evolucao"));
const Consultas = lazy(() => import("./paciente/Consultas"));
const Notificacoes = lazy(() => import("./paciente/Notificacoes"));
const RelatorioPaciente = lazy(() => import("./paciente/Relatorio"));
const LayoutPainel = lazy(() => import("./painel/Layout"));
const Visao = lazy(() => import("./painel/Visao"));
const Pacientes = lazy(() => import("./painel/Pacientes"));
const FichaPaciente = lazy(() => import("./painel/Ficha"));
const Alertas = lazy(() => import("./painel/Alertas"));
const Documentos = lazy(() => import("./painel/Documentos"));
const EnviarDocumento = lazy(() => import("./painel/EnviarDocumento"));
const ExamesRecebidos = lazy(() => import("./painel/ExamesRecebidos"));
const Agenda = lazy(() => import("./painel/Agenda"));
const Relatorios = lazy(() => import("./painel/Relatorios"));
const Configuracoes = lazy(() => import("./painel/Configuracoes"));

// Ao trocar de página, começa do topo (sem isso, clicar num link do rodapé abria a página nova já no rodapé).
// Com #âncora, rola até a seção assim que ela aparecer (a página pode carregar sob demanda).
// Voltar/avançar do navegador mantém a posição.
function RolagemDeRota() {
  const { pathname, hash, key } = useLocation();
  const tipo = useNavigationType();
  useEffect(() => {
    if (hash) {
      let tentativas = 0;
      let timer = 0;
      const ir = () => {
        const alvo = document.getElementById(decodeURIComponent(hash.slice(1)));
        if (alvo) alvo.scrollIntoView({ block: "start" });
        else if (tentativas++ < 40) timer = window.setTimeout(ir, 50);
      };
      ir();
      return () => window.clearTimeout(timer);
    }
    if (tipo !== "POP") window.scrollTo(0, 0);
  }, [pathname, hash, key, tipo]);
  return null;
}

function App() {
  return (
    <Suspense fallback={<Carregando className="min-h-screen" />}>
      <RolagemDeRota />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/o-app" element={<OApp />} />
        <Route path="/videos" element={<Videos />} />
        <Route path="/privacidade" element={<Legal pagina="privacidade" />} />
        <Route path="/termos" element={<Legal pagina="termos" />} />
        <Route path="/excluir-conta" element={<Legal pagina="excluir" />} />
        <Route path="/suporte" element={<Legal pagina="suporte" />} />
        <Route path="/entrar" element={<Entrar />} />
        <Route path="/convite/:token" element={<Convite />} />
        <Route path="/esqueci" element={<Esqueci />} />
        <Route path="/redefinir/:token" element={<Redefinir />} />
        <Route path="/app" element={<Protegido papel="paciente"><LayoutPaciente /></Protegido>}>
          <Route index element={<Inicio />} />
          <Route path="receitas" element={<Receitas />} />
          <Route path="exames" element={<Exames />} />
          <Route path="registros" element={<Registros />} />
          <Route path="atividades" element={<Atividades />} />
          <Route path="evolucao" element={<Evolucao />} />
          <Route path="consultas" element={<Consultas />} />
          <Route path="notificacoes" element={<Notificacoes />} />
          <Route path="perfil" element={<Perfil />} />
        </Route>
        <Route path="/app/relatorio" element={<Protegido papel="paciente"><RelatorioPaciente /></Protegido>} />
        <Route path="/painel" element={<Protegido papel="equipe"><LayoutPainel /></Protegido>}>
          <Route index element={<Visao />} />
          <Route path="pacientes" element={<Pacientes />} />
          <Route path="pacientes/:id" element={<FichaPaciente />} />
          <Route path="alertas" element={<Alertas />} />
          <Route path="documentos" element={<Documentos />} />
          <Route path="documentos/enviar" element={<EnviarDocumento />} />
          <Route path="exames" element={<ExamesRecebidos />} />
          <Route path="agenda" element={<Agenda />} />
          <Route path="relatorios" element={<Relatorios />} />
          <Route path="videos" element={<VideosPainel />} />
          <Route path="configuracoes" element={<Configuracoes />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

prepararNativo();

// Depois de um deploy, uma aba aberta pode pedir um pedaço do app que não existe mais: recarrega uma vez.
window.addEventListener("vite:preloadError", () => {
  if (!sessionStorage.getItem("cc-recarregou")) { sessionStorage.setItem("cc-recarregou", "1"); location.reload(); }
});
setTimeout(() => sessionStorage.removeItem("cc-recarregou"), 10000);

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <BrowserRouter>
      <ProvedorToast>
        <ProvedorSessao>
          <App />
        </ProvedorSessao>
      </ProvedorToast>
    </BrowserRouter>
  </StrictMode>,
);
