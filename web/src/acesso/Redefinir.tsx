import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { api } from "../api";
import { Aviso, Botao, Campo } from "../ui";
import { Moldura } from "./Moldura";

export default function Redefinir() {
  const { token } = useParams();
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState(false);
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (senha !== senha2) return setErro("As duas senhas não são iguais.");
    setEnviando(true);
    setErro(null);
    try { await api.post(`/api/redefinir/${token}`, { senha }); setFeito(true); } catch (x) { setErro((x as Error).message); } finally { setEnviando(false); }
  }
  return (
    <Moldura titulo="Nova senha">
      {feito ? (
        <Aviso tom="ok" titulo="Senha alterada.">Por segurança, saímos de todos os aparelhos. <Link to="/entrar" className="font-semibold underline">Entrar com a nova senha</Link></Aviso>
      ) : (
        <form onSubmit={enviar} className="space-y-5">
          <Campo rotulo="Nova senha" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} ajuda="Pelo menos 8 caracteres, com letras e números." />
          <Campo rotulo="Repita a senha" type="password" autoComplete="new-password" value={senha2} onChange={(e) => setSenha2(e.target.value)} />
          {erro && <Aviso tom="perigo">{erro}</Aviso>}
          <Botao type="submit" tamanho="lg" className="w-full" carregando={enviando}>Salvar nova senha</Botao>
        </form>
      )}
    </Moldura>
  );
}
