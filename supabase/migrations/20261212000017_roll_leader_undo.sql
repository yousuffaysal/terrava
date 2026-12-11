-- A leader taking a roll call can untick anyone on an open headcount (kind = 'roll'),
-- matching what they can tick. Safety check-ins ("I'm safe") stay owner-only.
create policy "roll marks: leader undo on roll" on public.trip_roll_marks
  for delete to authenticated
  using (exists (
    select 1 from public.trip_roll_calls r
    where r.id = roll_call_id and r.closed_at is null and r.kind = 'roll'
      and (select private.is_trip_leader(r.trip_id))
  ));
