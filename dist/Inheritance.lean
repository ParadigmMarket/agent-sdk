import Std

/- Paradigm's rule inheritance model. A domain element may be a tuple.
   Successful evaluation is total in this model. -/
namespace Paradigm
variable {Input Output : Type}

abbrev Rule (I O : Type) := I → O → Bool

def accepts (domain : List Input) (rules : List (Rule Input Output))
    (body : Input → Output) : Bool :=
  domain.all fun x => rules.all fun r => r x (body x)

theorem accepts_iff (domain : List Input) (rules : List (Rule Input Output))
    (body : Input → Output) :
    accepts domain rules body = true ↔
      ∀ x ∈ domain, ∀ r ∈ rules, r x (body x) = true := by
  simp only [accepts, List.all_eq_true]

theorem inherited (domain : List Input) (old added : List (Rule Input Output))
    (body : Input → Output)
    (ok : accepts domain (old ++ added) body = true) :
    accepts domain old body = true := by
  apply (accepts_iff domain old body).mpr
  intro x hx r hr
  exact (accepts_iff domain (old ++ added) body).mp ok x hx r
    (List.mem_append.mpr (Or.inl hr))

-- The additional list can contain the rules of any number of later generations.
theorem ancestor (domain : List Input) (old : List (Rule Input Output))
    (later : List (List (Rule Input Output))) (body : Input → Output)
    (ok : accepts domain (old ++ later.flatten) body = true) :
    accepts domain old body = true :=
  inherited domain old later.flatten body ok

example : accepts [0, 1, 2] [fun x y => decide (x ≤ y)] (fun x : Nat => x + 1) = true := by
  decide

example : accepts [0, 1, 2] [fun x y => decide (x ≤ y)] (fun _ : Nat => (0 : Nat)) = false := by
  decide

end Paradigm
