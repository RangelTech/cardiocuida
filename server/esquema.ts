/** Esquema do banco. Idempotente: roda a cada subida. Mudança futura entra como bloco novo no fim (nunca editar um já aplicado em produção). */
import type { Db } from "./db.ts";

const BLOCOS = [
  `
CREATE TABLE IF NOT EXISTS clinica (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usuario (
  id uuid PRIMARY KEY,
  nome text NOT NULL,
  login text UNIQUE,
  senha_hash text,
  papel text NOT NULL CHECK (papel IN ('medica','secretaria','equipe','paciente')),
  erros int NOT NULL DEFAULT 0,
  travado_ate timestamptz,
  convite_token text UNIQUE,
  convite_expira timestamptz,
  redefinir_token text UNIQUE,
  redefinir_expira timestamptz,
  ativo boolean NOT NULL DEFAULT true,
  ultimo_acesso timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessao (
  token_hash text PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  expira timestamptz NOT NULL,
  ip text,
  agente text,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS paciente (
  id uuid PRIMARY KEY,
  usuario_id uuid UNIQUE REFERENCES usuario(id) ON DELETE SET NULL,
  nome text NOT NULL,
  nascimento date,
  sexo text CHECK (sexo IN ('F','M')),
  celular text,
  email text,
  altura_cm numeric,
  plano text CHECK (plano IN ('semestral','anual')),
  plano_inicio date,
  objetivos text[] NOT NULL DEFAULT '{}',
  meta_pas int NOT NULL DEFAULT 130,
  meta_pad int NOT NULL DEFAULT 80,
  meta_peso numeric,
  meta_cintura numeric,
  meta_ldl numeric,
  meta_aerobico_min int NOT NULL DEFAULT 150,
  observacoes text,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS consentimento (
  id uuid PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  documento text NOT NULL,
  versao text NOT NULL,
  aceito_em timestamptz NOT NULL DEFAULT now(),
  ip text,
  revogado_em timestamptz
);

CREATE TABLE IF NOT EXISTS arquivo (
  id uuid PRIMARY KEY,
  nome text NOT NULL,
  mime text NOT NULL,
  tamanho int NOT NULL,
  sha256 text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documento (
  id uuid PRIMARY KEY,
  paciente_id uuid NOT NULL REFERENCES paciente(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('receita','plano_alimentar','pedido_exames','atestado','orientacao','outro')),
  titulo text NOT NULL,
  data date NOT NULL,
  validade date,
  itens jsonb NOT NULL DEFAULT '[]'::jsonb,
  recado text,
  arquivo_id uuid REFERENCES arquivo(id),
  assinatura_icp boolean NOT NULL DEFAULT false,
  assinatura_detalhe text,
  lido_em timestamptz,
  criado_por uuid REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exame (
  id uuid PRIMARY KEY,
  paciente_id uuid NOT NULL REFERENCES paciente(id) ON DELETE CASCADE,
  categoria text NOT NULL CHECK (categoria IN ('laboratorio','imagem','outro')),
  titulo text NOT NULL,
  data date NOT NULL,
  arquivo_id uuid REFERENCES arquivo(id),
  enviado_por text NOT NULL CHECK (enviado_por IN ('paciente','equipe')),
  visto_em timestamptz,
  comentario text,
  comentado_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exame_resultado (
  id uuid PRIMARY KEY,
  exame_id uuid NOT NULL REFERENCES exame(id) ON DELETE CASCADE,
  analito text NOT NULL,
  valor numeric NOT NULL,
  unidade text NOT NULL DEFAULT '',
  ref_min numeric,
  ref_max numeric,
  ordem int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS registro_pa (
  id uuid PRIMARY KEY,
  paciente_id uuid NOT NULL REFERENCES paciente(id) ON DELETE CASCADE,
  pas int NOT NULL CHECK (pas BETWEEN 60 AND 260),
  pad int NOT NULL CHECK (pad BETWEEN 30 AND 160),
  pulso int CHECK (pulso BETWEEN 30 AND 220),
  momento text NOT NULL CHECK (momento IN ('manha','tarde','noite','sintoma')),
  sintoma text,
  medido_em timestamptz NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS registro_pa_pac ON registro_pa (paciente_id, medido_em DESC);

CREATE TABLE IF NOT EXISTS registro_medida (
  id uuid PRIMARY KEY,
  paciente_id uuid NOT NULL REFERENCES paciente(id) ON DELETE CASCADE,
  peso numeric CHECK (peso BETWEEN 25 AND 350),
  cintura numeric CHECK (cintura BETWEEN 40 AND 250),
  medido_em timestamptz NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CHECK (peso IS NOT NULL OR cintura IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS registro_medida_pac ON registro_medida (paciente_id, medido_em DESC);

CREATE TABLE IF NOT EXISTS atividade (
  id uuid PRIMARY KEY,
  paciente_id uuid NOT NULL REFERENCES paciente(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  detalhe text,
  tipo text NOT NULL CHECK (tipo IN ('aerobico','forca','habito')),
  minutos int,
  dias int[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}',
  ativo boolean NOT NULL DEFAULT true,
  ordem int NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS atividade_feita (
  atividade_id uuid NOT NULL REFERENCES atividade(id) ON DELETE CASCADE,
  dia date NOT NULL,
  minutos int,
  feito_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (atividade_id, dia)
);

CREATE TABLE IF NOT EXISTS consulta (
  id uuid PRIMARY KEY,
  paciente_id uuid NOT NULL REFERENCES paciente(id) ON DELETE CASCADE,
  inicio timestamptz NOT NULL,
  duracao_min int NOT NULL DEFAULT 50,
  tipo text NOT NULL CHECK (tipo IN ('primeira','retorno','avaliacao','online')),
  status text NOT NULL DEFAULT 'agendada' CHECK (status IN ('agendada','confirmada','realizada','cancelada','faltou')),
  observacao text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS consulta_inicio ON consulta (inicio);

CREATE TABLE IF NOT EXISTS alerta (
  id uuid PRIMARY KEY,
  paciente_id uuid NOT NULL REFERENCES paciente(id) ON DELETE CASCADE,
  regra text NOT NULL,
  gravidade text NOT NULL CHECK (gravidade IN ('atencao','urgente','info')),
  detalhe text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  resolvido_em timestamptz,
  resolvido_por uuid REFERENCES usuario(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS alerta_aberto ON alerta (paciente_id, regra) WHERE resolvido_em IS NULL;

CREATE TABLE IF NOT EXISTS notificacao (
  id uuid PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  corpo text,
  link text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  lida_em timestamptz
);

CREATE TABLE IF NOT EXISTS auditoria (
  id bigserial PRIMARY KEY,
  usuario_id uuid,
  acao text NOT NULL,
  alvo text,
  alvo_id text,
  paciente_id uuid,
  ip text,
  em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auditoria_pac ON auditoria (paciente_id, em DESC);

CREATE TABLE IF NOT EXISTS exclusao (
  id uuid PRIMARY KEY,
  paciente_nome text NOT NULL,
  pedida_em timestamptz NOT NULL DEFAULT now(),
  apagado text NOT NULL,
  retido text NOT NULL
);
`,
  // 31/12/2026: vídeos do site (Instagram e YouTube), cadastrados pela equipe no painel.
  `
CREATE TABLE IF NOT EXISTS video (
  id uuid PRIMARY KEY,
  plataforma text NOT NULL CHECK (plataforma IN ('instagram','youtube')),
  codigo text NOT NULL,
  url text NOT NULL,
  titulo text NOT NULL,
  descricao text,
  publicado boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plataforma, codigo)
);
CREATE INDEX IF NOT EXISTS video_pub ON video (publicado, criado_em DESC);
`,
];

export async function migrar(db: Db): Promise<void> {
  for (const b of BLOCOS) await db.exec(b);
  await db.exec(`INSERT INTO clinica (id) VALUES (1) ON CONFLICT DO NOTHING`);
}
