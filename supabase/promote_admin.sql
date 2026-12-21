-- Promoção manual do primeiro administrador.
-- Rode SOMENTE depois de:
--   1. aplicar supabase/migrations/20261221120000_fase1_schema.sql
--   2. criar a conta no Auth com o e-mail abaixo (Authentication > Users, ou cadastro em /entrar)
--
-- Não execute este arquivo como migração automática.
-- O frontend não consegue alterar profiles.role.

-- update public.profiles
-- set role = 'admin'
-- where email = '3msolucoes02@gmail.com';

-- Conferência (deve retornar role = admin):
-- select id, email, role
-- from public.profiles
-- where email = '3msolucoes02@gmail.com';
