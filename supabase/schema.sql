-- Garra da Sorte: perfis e ranking.
-- Rode uma vez no SQL Editor do Supabase. As tabelas ficam fechadas:
-- o jogo só usa as funções abaixo, e nenhuma devolve o e-mail de ninguém.

create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  apelido text not null check (apelido ~ '^[A-Za-zÀ-ÖØ-öø-ÿ0-9_ -]{3,16}$' and apelido = btrim(apelido)),
  criado_em timestamptz not null default now()
);
create unique index if not exists perfis_apelido_unico on public.perfis (lower(apelido));

create table if not exists public.capturas (
  id bigint generated always as identity primary key,
  jogador uuid not null references public.perfis (id) on delete cascade,
  bicho text not null check (bicho in ('Preguiça','Vaquinha','Ursinho','Coelha','Tigrinho','Pintinho','Sapinho','Pinguim','Dino','Tartaruga','Polvo','Capivara')),
  nivel text not null check (nivel in ('facil','normal','dificil','mestre')),
  criado_em timestamptz not null default now()
);
create index if not exists capturas_jogador on public.capturas (jogador, criado_em desc);

alter table public.perfis enable row level security;
alter table public.capturas enable row level security;
revoke all on public.perfis, public.capturas from anon, authenticated;

create or replace function public.meu_perfil()
returns table (apelido text, total bigint)
language sql stable security definer set search_path = '' as $$
  select p.apelido, (select count(*) from public.capturas c where c.jogador = p.id)
  from public.perfis p where p.id = auth.uid();
$$;

create or replace function public.definir_apelido(novo text)
returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'entre primeiro'; end if;
  novo := btrim(regexp_replace(novo, '\s+', ' ', 'g'));
  insert into public.perfis (id, apelido) values (auth.uid(), novo)
  on conflict (id) do update set apelido = excluded.apelido;
  return novo;
end $$;

-- A física roda no navegador, então isto só barra abuso grosseiro (rajadas e volume).
create or replace function public.registrar_captura(p_bicho text, p_nivel text)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare eu uuid := auth.uid(); recentes int; hoje int;
begin
  perform 1 from public.perfis where id = eu for update;
  if not found then raise exception 'sem perfil'; end if;
  select count(*) filter (where criado_em > now() - interval '8 seconds'), count(*)
    into recentes, hoje from public.capturas where jogador = eu and criado_em > now() - interval '1 day';
  if recentes >= 3 or hoje >= 500 then raise exception 'muitas capturas em pouco tempo'; end if;
  insert into public.capturas (jogador, bicho, nivel) values (eu, p_bicho, p_nivel);
  return (select count(*) from public.capturas where jogador = eu);
end $$;

create or replace function public.ranking()
returns table (posicao bigint, apelido text, total bigint, eu boolean)
language sql stable security definer set search_path = '' as $$
  with t as (
    select p.id, p.apelido, count(*) as total, max(c.criado_em) as ultima
    from public.perfis p join public.capturas c on c.jogador = p.id group by p.id, p.apelido
  ), r as (
    select row_number() over (order by total desc, ultima) as posicao, * from t
  )
  select r.posicao, r.apelido, r.total, coalesce(r.id = auth.uid(), false)
  from r where r.posicao <= 50 or r.id = auth.uid() order by r.posicao;
$$;

create or replace function public.apagar_perfil()
returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke all on function public.meu_perfil(), public.definir_apelido(text), public.registrar_captura(text, text), public.ranking(), public.apagar_perfil() from public, anon;
grant execute on function public.meu_perfil(), public.definir_apelido(text), public.registrar_captura(text, text), public.apagar_perfil() to authenticated;
grant execute on function public.ranking() to anon, authenticated;
