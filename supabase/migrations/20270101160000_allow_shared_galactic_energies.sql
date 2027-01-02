-- GALAKTIČNI METULJ · dovolimo več sodelujočih z isto energijo
-- En račun ima lahko eno prijavo; energija pa ni več ekskluzivna.
alter table public.galactic_butterfly_participants
  drop constraint if exists galactic_butterfly_participants_energy_code_key;
