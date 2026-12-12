import { HeartPulse, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

/** Tela de acesso: painel da marca (computador) + formulário. No celular, só o formulário com a marca no topo. */
export function Moldura({ titulo, subtitulo, children }: { titulo: string; subtitulo?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden overflow-hidden bg-vinho-800 lg:block">
        <img src="/marca/hero.webp" alt="" className="absolute inset-0 size-full object-cover object-top opacity-35 mix-blend-luminosity" />
        <div className="absolute inset-0 bg-gradient-to-t from-vinho-900 via-vinho-800/70 to-vinho-700/40" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-white/15"><HeartPulse className="size-6" /></span>
            <span className="titulo-serif text-xl font-semibold">CardioCuida</span>
          </Link>
          <div>
            <p className="titulo-serif max-w-md text-[40px] font-semibold leading-[1.1]">Cuidado de perto, entre uma consulta e outra.</p>
            <p className="mt-4 max-w-md text-lg text-white/75">Área do paciente da Dra. Claudinelli Aguilar · Cardiologia e Nutrologia · CRM 6781 · RQE 2511</p>
            <p className="mt-10 flex items-center gap-2 text-sm text-white/60"><ShieldCheck className="size-4" />Dados de saúde protegidos, conforme a LGPD.</p>
          </div>
        </div>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <Link to="/" className="flex items-center gap-2.5 text-vinho-700 lg:hidden">
          <span className="grid size-10 place-items-center rounded-xl bg-vinho-600 text-white"><HeartPulse className="size-5" /></span>
          <span className="titulo-serif text-lg font-semibold">CardioCuida</span>
        </Link>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          <h1 className="titulo-serif text-[34px] font-semibold leading-tight text-vinho-800">{titulo}</h1>
          {subtitulo && <p className="mt-2 text-[16px] text-suave">{subtitulo}</p>}
          <div className="mt-8">{children}</div>
        </div>
        <p className="text-center text-xs text-apagado">CardioCuida · desenvolvido por Rangel Tech · <Link to="/privacidade" className="underline">Privacidade</Link></p>
      </main>
    </div>
  );
}
