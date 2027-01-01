import Std

/- Paradigm • independent executable semantics for the Vault challenge.
   All functions here operate on Nat. No VM code or generated terms are imported. -/
namespace Paradigm

structure Request where
  spent : Nat
  amount : Nat
  cap : Nat
  deriving Repr

def original (q : Request) : Bool :=
  decide (q.spent + q.amount ≤ q.cap)

def forgetHistory (q : Request) : Bool :=
  decide (q.amount ≤ q.cap)

def guarded (q : Request) : Bool :=
  decide (q.spent ≤ q.cap ∧ q.amount ≤ q.cap - q.spent)

def inherits (parent child : Request → Bool) : Prop :=
  ∀ q, parent q = child q

theorem acrossGenerations (a b c : Request → Bool)
    (ab : inherits a b) (bc : inherits b c) : inherits a c := by
  intro q
  exact (ab q).trans (bc q)

theorem guardedInherits : inherits original guarded := by
  intro q
  have h : (q.spent + q.amount ≤ q.cap) ↔
      (q.spent ≤ q.cap ∧ q.amount ≤ q.cap - q.spent) := by
    constructor <;> intro h1 <;> omega
  by_cases h1 : q.spent + q.amount ≤ q.cap
  · have h2 := h.mp h1
    exact (decide_eq_true h1).trans (decide_eq_true h2).symm
  · have h2 : ¬ (q.spent ≤ q.cap ∧ q.amount ≤ q.cap - q.spent) :=
      fun h3 => h1 (h.mpr h3)
    exact (decide_eq_false h1).trans (decide_eq_false h2).symm

theorem forgettingFails : ¬ inherits original forgetHistory := by
  intro h
  have bad := h ⟨80, 40, 100⟩
  have ne : original ⟨80, 40, 100⟩ ≠ forgetHistory ⟨80, 40, 100⟩ := by decide
  exact ne bad

def bit (v : Bool) : String := if v then "1" else "0"

-- One trace row per tuple. Changes in enumeration order are observable.
def trace (q : Request) : String :=
  bit (original q) ++ bit (forgetHistory q) ++ bit (guarded q)

end Paradigm

def main : IO Unit := do
  for amount in List.range 101 do
    for spent in List.range 101 do
      IO.println (Paradigm.trace ⟨spent, amount, 100⟩)

