# CardioCuida

Acompanhamento de pacientes da Dra. Claudinelli Aguilar (Cardiologia e Nutrologia, Goiânia).

- **Site** (`/`): apresentação da Dra. e do app.
- **Área do paciente** (`/app`): pressão, medidas, receitas, exames, atividades, evolução e consultas.
- **Painel da equipe** (`/painel`): carteira de pacientes, alertas por regras fixas, agenda, documentos e relatórios.

Sem inteligência artificial: todo alerta vem de regra fixa e configurável.

## Rodar local

```sh
pnpm install
pnpm build
CARDIO_DADOS=.dados node server/main.ts   # http://localhost:8787
```

Sem `DATABASE_URL`, usa PGlite em `.dados` e gera dados fictícios de demonstração relativos à data atual.
Para dados frescos, apague `.dados` antes de subir.

Desenvolvimento: `pnpm dev:api` e `pnpm dev:web` em terminais separados. Checagem de tipos: `pnpm typecheck`.

## Stack

Node 24 (TypeScript direto), Hono, Postgres, Vite, React 19, Tailwind v4, Recharts.

Desenvolvido pela Rangel Tech.
