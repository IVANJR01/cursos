-- ============================================================
-- Termine Seus Estudos — banco de dados (Supabase)
-- Cole tudo no Supabase > SQL Editor > Run
-- ============================================================

create table if not exists public.alunos (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  nome text not null,
  cpf text not null unique check (cpf ~ '^[0-9]{11}$'),
  nascimento date not null,
  whatsapp text not null,
  email text not null,
  etapa text not null default 'Ensino Médio',
  forma_pagamento text not null check (forma_pagamento in ('pix','cartao')),
  status text not null default 'aguardando_pagamento'
    check (status in ('aguardando_pagamento','pagamento_confirmado','prova_realizada','aprovado','certificado_enviado','reprovado','cancelado')),
  pago_em timestamptz,
  aprovado_em timestamptz,
  enviado_em timestamptz,
  observacao text
);

alter table public.alunos enable row level security;

-- Visitantes NÃO leem a tabela diretamente. Só o administrador logado.
drop policy if exists "admin le e edita" on public.alunos;
create policy "admin le e edita" on public.alunos
  for all to authenticated using (true) with check (true);

-- Cadastro público (devolve o próprio registro)
create or replace function public.cadastrar_aluno(
  p_nome text, p_cpf text, p_nascimento date, p_whatsapp text,
  p_email text, p_etapa text, p_forma_pagamento text
) returns public.alunos
language plpgsql security definer set search_path = public as $$
declare r public.alunos;
begin
  if date_part('year', age(p_nascimento)) < 18 then
    raise exception 'Idade mínima: 18 anos';
  end if;
  insert into public.alunos (nome, cpf, nascimento, whatsapp, email, etapa, forma_pagamento)
  values (p_nome, p_cpf, p_nascimento, p_whatsapp, p_email, p_etapa, p_forma_pagamento)
  on conflict (cpf) do nothing
  returning * into r;
  if r.id is null then
    select * into r from public.alunos where cpf = p_cpf and nascimento = p_nascimento;
    if r.id is null then raise exception 'CPF já cadastrado'; end if;
  end if;
  return r;
end $$;

-- Consulta pública: só com CPF + data de nascimento corretos
create or replace function public.consultar_aluno(p_cpf text, p_nascimento date)
returns public.alunos
language sql security definer set search_path = public as $$
  select * from public.alunos where cpf = p_cpf and nascimento = p_nascimento limit 1;
$$;

create or replace function public.marcar_prova_realizada(p_cpf text, p_nascimento date)
returns void
language sql security definer set search_path = public as $$
  update public.alunos set status = 'prova_realizada'
  where cpf = p_cpf and nascimento = p_nascimento and status = 'pagamento_confirmado';
$$;

grant execute on function public.cadastrar_aluno, public.consultar_aluno, public.marcar_prova_realizada to anon, authenticated;

-- Depois: Supabase > Authentication > Users > "Add user" para criar o SEU login do painel.
-- Desative "Allow new users to sign up" em Authentication > Providers > Email.
