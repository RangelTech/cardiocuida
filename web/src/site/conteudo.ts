/**
 * Textos do site da Dra. Claudinelli Aguilar, copiados do site atual (claudinelliaguilar.com.br, lido em 11/12/2026)
 * com autorização (decisão do Lucas: mesmas promessas, fotos e textos). Não inventar depoimento nem número.
 */
export const WHATSAPP = "556291334128";
export const linkWhats = (txt = "Olá, encontrei o link no site e gostaria de agendar uma consulta.") => `https://api.whatsapp.com/send?phone=${WHATSAPP}&text=${encodeURIComponent(txt)}`;

export const HERO = {
  selo: "Cardiologia | Nutrologia",
  titulo: "Depois dos 40, Seu Corpo Pede um Cuidado Diferente",
  subtitulo: "Cardiologista com mais de 30 anos de experiência e expertize em emagrecimento seguro para mulheres no climatério e menopausa.",
};

export const PROBLEMAS = {
  selo: "Você se identifica?",
  titulo: "Situações que o Acompanhamento Resolve",
  texto: "Se você enfrenta alguma dessas situações, o Plano de Acompanhamento Cardiovascular foi desenvolvido pensando em você.",
  itens: [
    { titulo: "Dificuldade de emagrecer após os 40", texto: "O metabolismo muda e as estratégias que funcionavam antes já não trazem resultados." },
    { titulo: "Ganho de peso na menopausa", texto: "As alterações hormonais do climatério e menopausa favorecem o acúmulo de gordura abdominal." },
    { titulo: "Efeito sanfona", texto: "Ciclos repetidos de perda e ganho de peso que prejudicam a saúde e a autoestima." },
    { titulo: "Obesidade com risco cardiovascular", texto: "Hipertensão, dislipidemia e diabetes associados ao excesso de peso exigem cuidado especializado." },
    { titulo: "Medo de tratamentos inseguros", texto: "Receio de abordagens superficiais ou sem acompanhamento médico adequado." },
  ],
};

export const SOBRE = {
  selo: "Sobre a Profissional",
  titulo: "Dra. Claudinelli Aguilar",
  paragrafos: [
    "Tenho mais de três décadas de experiência em cardiologia, construí minha trajetória com base na excelência clínica e no cuidado humanizado. Ao longo desse caminho, mantive uma formação contínua que me levou também à nutrologia, unindo duas especialidades essenciais para quem busca emagrecer com segurança e responsabilidade.",
    "Atuo com foco especial em pessoas 40+, mulheres no climatério e na menopausa, além de pacientes com obesidade e risco cardiovascular aumentado. Procuro fazer uma abordagem integral da medicina, de forma estruturada e sempre baseada em evidências científicas.",
  ],
  cartoes: [
    { titulo: "Formação Sólida", texto: "Graduada pela Universidade Federal de Goiás em 1993" },
    { titulo: "Especialização", texto: "Cardiologia com pós-graduação em Nutrologia" },
    { titulo: "Experiência", texto: "Mais de 30 anos de prática clínica dedicada" },
    { titulo: "Foco de Atuação", texto: "Emagrecimento, síndrome metabólica e saúde cardiovascular 50+" },
  ],
};

export const METODO = {
  selo: "Metodologia",
  titulo: "Como Funciona o Acompanhamento",
  texto: "Uma jornada estruturada e previsível para você emagrecer com segurança cardiológica.",
  passos: [
    { titulo: "Avaliação Completa", texto: "Avaliação cardiológica e metabólica detalhada para entender seu estado de saúde atual e identificar riscos." },
    { titulo: "Definição de Metas", texto: "Estabelecimento de metas realistas e personalizadas, considerando seu histórico e objetivos de vida." },
    { titulo: "Acompanhamento Contínuo", texto: "Consultas regulares com monitoramento da evolução, ajustes de conduta e suporte constante." },
    { titulo: "Equipe Multidisciplinar", texto: "Atuação integrada com Nutricionista, Educador Físico e Psicólogo para resultados completos." },
    { titulo: "Monitoramento por IA", texto: "Tecnologia de Inteligência Artificial para acompanhar sua evolução e otimizar seu tratamento." },
  ],
};

export const PLANOS = {
  titulo: "Escolha o Plano Ideal para Você",
  itens: [
    {
      nome: "Plano Semestral", duracao: "6 meses", destaque: false,
      texto: "Ideal para quem busca resultados consistentes em médio prazo com acompanhamento estruturado.",
      inclui: ["Avaliação cardiológica inicial", "Consultas mensais de acompanhamento", "Suporte da equipe multidisciplinar", "Monitoramento por IA", "Acesso ao protocolo de emagrecimento"],
    },
    {
      nome: "Plano Anual", duracao: "12 meses", destaque: true,
      texto: "Recomendado para mudanças profundas e duradouras, com tempo adequado para consolidar novos hábitos.",
      inclui: ["Tudo do plano semestral", "Mudanças comportamentais duradouras", "Maior tempo para ajustes finos", "Consolidação de resultados", "Prevenção do efeito sanfona"],
    },
  ],
};

export const DIFERENCIAIS = {
  selo: "Por que escolher",
  titulo: "Diferenciais do Acompanhamento",
  itens: [
    { titulo: "Cardiologia Aplicada", texto: "Emagrecimento orientado por uma cardiologista, garantindo segurança cardiovascular em cada etapa." },
    { titulo: "Redução de Risco Real", texto: "Foco na diminuição efetiva do risco cardiovascular, não apenas na perda de peso." },
    { titulo: "+30 Anos de Prática", texto: "Três décadas de experiência clínica traduzidas em conhecimento e confiança." },
    { titulo: "Equipe Multidisciplinar", texto: "Nutricionista, Educador Físico e Psicólogo trabalhando de forma integrada." },
    { titulo: "Tecnologia e IA", texto: "Monitoramento inteligente da evolução para otimizar resultados e ajustes de conduta." },
    { titulo: "Abordagem Estruturada", texto: "Metodologia clara e previsível, com metas definidas e acompanhamento contínuo." },
  ],
};

export const DEPOIMENTOS = {
  selo: "Depoimentos",
  titulo: "O que Dizem as Pacientes",
  itens: [
    { texto: "Tenho a Doutora Claudinelli como uma profissional de referência bem criteriosa com atendimento humanizado e com eficiência nos resultados.", nome: "Marina Cardoso", detalhe: "Acompanhamento nutrologia • Janeiro 2026" },
    { texto: "É a melhor e mais completa profissional que já vi no tratamento de perda de peso e proteção cardiovascular.", nome: "Lidiane Mesquita", detalhe: "Consulta médica • Dezembro 2025" },
    { texto: "Excelente profissional! Me acompanha há quase 2 décadas!", nome: "Symone Calil", detalhe: "Acompanhamento nutrologia • Dezembro 2025" },
    { texto: "Excelente profissional, na técnica e na empatia. Conduz com calma e precisão o tratamento.", nome: "Lívia", detalhe: "Consulta médica • Dezembro 2025" },
    { texto: "Dra. Claudinelli é uma médica completa, super humana, interessada em sua história, em suas necessidades... extremamente estudiosa e profissional... te avalia em cada detalhe e se preocupa com o todo, priorizando tanto a saúde do seu corpo como do seu emocional... estou encantada!!! Super indico!!!", nome: "Karina Sampaio", detalhe: "Consulta verificada" },
    { texto: "Consulta tranquila e acolhedora. Cuidadosa e empática. A Dra Claudinelli é uma profissional muito diferenciada. E o que me encanta nela é a escuta ativa e atenciosa, pra além, claro, de todo o conhecimento técnico.", nome: "Ana Valéria", detalhe: "Consulta verificada" },
  ],
};

export const FAQ = {
  selo: "Tire suas dúvidas",
  titulo: "Perguntas Frequentes",
  itens: [
    { p: "Atende convênios ou somente particular?", r: "O atendimento é particular. Isso permite um acompanhamento mais próximo, personalizado e sem as limitações impostas pelos convênios, garantindo tempo e atenção adequados em cada consulta." },
    { p: "Para quem o plano é indicado?", r: "O Plano de Acompanhamento é especialmente indicado para pessoas acima de 40 anos, mulheres no climatério ou menopausa que desejam emagrecer com segurança, bem como para homens e mulheres 50+ com obesidade e risco cardiovascular aumentado." },
    { p: "Qual a diferença entre o plano de 6 e 12 meses?", r: "O plano de 6 meses é ideal para resultados consistentes em médio prazo. Já o plano de 12 meses é recomendado para mudanças mais profundas e duradouras, oferecendo tempo adequado para consolidar novos hábitos e prevenir o efeito sanfona." },
    { p: "O acompanhamento é individual?", r: "Sim, todo o acompanhamento é individual e personalizado. Cada paciente recebe atenção exclusiva, com plano terapêutico desenvolvido especificamente para suas necessidades e objetivos." },
    { p: "Como funciona o suporte da equipe multidisciplinar?", r: "A equipe multidisciplinar atua de forma integrada. Nutricionista, Educador Físico e Psicólogo trabalham em conjunto com a Dra. Claudinelli, compartilhando informações e alinhando condutas para garantir resultados completos e sustentáveis." },
    { p: "Como funciona o app CardioCuida?", r: "Quem está em acompanhamento recebe um convite para o app. Nele você registra pressão, peso e cintura, envia exames, vê suas receitas e as orientações da Dra., marca as atividades combinadas na consulta e acompanha sua evolução em gráficos. A Dra. vê seus registros entre uma consulta e outra." },
  ],
};

/** Consultório (endereço público: Doctoralia e CNES). */
export const CONSULTORIO = {
  endereco: "Av. Dep. Jamel Cecílio, 2929",
  bairro: "Jardim Goiás, Goiânia - GO, 74810-100",
  mapa: "https://www.google.com/maps/search/?api=1&query=Av.+Dep.+Jamel+Cec%C3%ADlio%2C+2929+-+Jardim+Goi%C3%A1s%2C+Goi%C3%A2nia+-+GO%2C+74810-100",
};

export const RODAPE = {
  nome: "Dra. Claudinelli Aguilar",
  especialidade: "Cardiologia | Nutrologia",
  registro: "CRM 6781 | RQE 2511",
  cidade: "Goiânia - GO",
  direitos: "© 2026 Dra. Claudinelli Aguilar. Todos os direitos reservados.",
};
