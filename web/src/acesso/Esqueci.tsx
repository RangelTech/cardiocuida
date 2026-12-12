import { MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../api";
import { Aviso, Botao, Campo } from "../ui";
import { Moldura } from "./Moldura";

export default function Esqueci() {
  const [login, setLogin] = useState("");
  const [feito, setFeito] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    try { await api.post("/api/esqueci", { login }); setFeito(true); } catch (x) { setErro((x as Error).message); } finally { setEnviando(false); }
  }
  return (
    <Moldura titulo="Esqueci minha senha" subtitulo="Informe o e-mail ou celular do seu acesso. Enviamos um link para criar uma senha nova.">
      {feito ? (
        <div className="rounded-2xl border border-linha bg-papel p-6 text-center">
          <MailCheck className="mx-auto size-10 text-vinho-600" />
          <p className="mt-3 font-semibold">Pronto!</p>
          <p className="mt-1 text-suave">Se existir uma conta com esse acesso, você vai receber as instruções em instantes. O link vale por 1 hora.</p>
          <Link to="/entrar" className="mt-5 inline-block font-semibold text-vinho-700">Voltar para o login</Link>
        </div>
      ) : (
        <form onSubmit={enviar} className="space-y-5">
          <Campo rotulo="E-mail ou celular" value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" required />
          {erro && <Aviso tom="perigo">{erro}</Aviso>}
          <Botao type="submit" tamanho="lg" className="w-full" carregando={enviando}>Enviar link</Botao>
          <Link to="/entrar" className="block text-center font-medium text-vinho-700">Voltar</Link>
        </form>
      )}
    </Moldura>
  );
}
