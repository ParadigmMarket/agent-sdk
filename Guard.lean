import Std

-- Natural numbers model u64s interpreted without wraparound.
-- The guard must reject an already-overspent account, even for amount zero.
theorem guarded_sub_equiv (spent amount cap : Nat) :
    (spent ≤ cap ∧ amount ≤ cap - spent) ↔ spent + amount ≤ cap := by
  constructor <;> intro h <;> omega

-- A concrete witness for unsigned addition modulo 2^64.
example : (18446744073709551615 + 1 : Nat) % 18446744073709551616 = 0 := by
  decide
