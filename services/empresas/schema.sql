-- Pode rodar mais de uma vez: só cria o que ainda não existe.

-- Dados públicos de cada CNPJ, compartilhados entre os usuários
create table if not exists companies (
  cnpj text primary key,
  name text,
  legal_name text not null,
  cnae text,
  activity text,
  city text,
  state text,
  fetched_at timestamptz not null default now()
);

-- Catálogo de cada usuário. Sem chave estrangeira para companies: a empresa
-- pode ser cadastrada pelo nome do cupom enquanto a consulta está fora do ar
create table if not exists catalog (
  user_id text not null,
  cnpj text not null,
  name text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, cnpj)
);
