import Std

-- Paradigm translated model. Check with Lean 4.
-- v0 = spent
-- v1 = amount

-- Inherited from gen 1
theorem gen_1_rule_1
    (v0 : Int) (lo0 : (0 : Int) ≤ v0) (hi0 : v0 ≤ (100 : Int))
    (v1 : Int) (lo1 : (0 : Int) ≤ v1) (hi1 : v1 ≤ (100 : Int)) :
    (((v0 + v1) ≤ (100 : Int)) ↔ ((v0 + v1) ≤ (100 : Int))) := by
  constructor <;> intro h <;> omega

-- Inherited from gen 1
theorem gen_2_rule_1
    (v0 : Int) (lo0 : (0 : Int) ≤ v0) (hi0 : v0 ≤ (100 : Int))
    (v1 : Int) (lo1 : (0 : Int) ≤ v1) (hi1 : v1 ≤ (100 : Int)) :
    (((((100 : Int) - v0) - v1) ≥ (0 : Int)) ↔ ((v0 + v1) ≤ (100 : Int))) := by
  constructor <;> intro h <;> omega
