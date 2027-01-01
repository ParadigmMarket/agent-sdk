import {sdkDocs} from './sdk-docs.mjs'
export const docs={
...sdkDocs,
start:['Policy language',`
<p>Paradigm includes a policy language for writing functions whose guarantees survive rewrites. Write a <code>gen</code> block for each version. Every <code>ensure</code> clause applies to the current generation and all that follow.</p>
<p>The JavaScript compiler runs <code>.pdm</code> files in your browser. The verifier checks every input in the declared ranges. The Lean 4 backend translates supported guarantees into theorem statements and proof scripts for independent checking.</p>
<h3>Three ways to explore</h3>
<p>Start with a <a href="#playground/vault">spending limit</a>, replay a <a href="#playground/reset">failed rewrite</a>, or inspect the <a href="#proofs">Lean 4 reference model</a>.</p>
<h3>Your first program</h3>
<p>Open the <a href="#playground/square">square example</a> and choose <b>Run checks</b>. The first generation defines a square. Its rule says that every result must be non-negative.</p>
<pre>program Square
input x: -50..50

gen 1 {
  return x * x
  ensure result &gt;= 0
}

gen 2 {
  return x * x * 1
  ensure result == x * x
}</pre>
<p>Both generations pass for all 101 integers. Choose <b>Evolve</b> to search for a shorter equivalent body. Removing the redundant multiplication saves two VM instructions. The new generation inherits both rules.</p>
<h3>Make it fail</h3>
<p>Change the second return expression to <code>x</code>. Run checks again. For <code>x = -50</code>, the program returns −50, violating the rule from generation 1. Choose <b>Replay counterexample</b> to compare generations at that exact input.</p>
<p>Examples keep separate edits until the page reloads. Use Copy code to keep a copy before leaving. Use the circular arrow to restore the selected example.</p>`],
syntax:['Language syntax',`
<p>A file has a name, one or more bounded inputs, optional integer constants and consecutive generation blocks. Whitespace separates tokens. A double slash starts a comment through the end of its line.</p>
<pre>program Vault
input spent: 0..100
input amount: 0..100
const cap = 100

gen 1 {
  return spent + amount &lt;= cap
  ensure result == (spent + amount &lt;= cap)
}</pre>
<h3>Grammar</h3>
<pre>file   = "program" name decl+ gen+
decl   = "input" name ":" int ".." int
       | "const" name "=" int
gen    = "gen" nat "{" "return" expr rule* "}"
rule   = "ensure" expr
expr   = nat | bool | name | "result"
       | "(" expr ")" | unary expr
       | expr binary expr
bool   = "true" | "false"
int    = "-"? nat</pre>
<p>Names are case-sensitive. Start with an ASCII letter or underscore, followed by letters, underscores or digits. Keywords are reserved. Inputs and constants share one namespace. Inside an <code>ensure</code> expression, <code>result</code> is the current return value.</p>
<h3>Types and precedence</h3>
<pre>Highest   !   -           unary
          *   /   %       integer arithmetic
          +   -           integer arithmetic
          &lt;   &lt;=  &gt;  &gt;=   integer comparison
          ==  !=          equal types
          &amp;&amp;              boolean AND
Lowest    ||              boolean OR</pre>
<p>Binary operators associate to the left. Integers range from −9,007,199,254,740,991 through 9,007,199,254,740,991. Division truncates toward zero. The remainder takes the sign of the dividend. Both sides of a logical operator are evaluated. Overflow and division by zero fail the case. No implicit type conversions occur.</p>
<p>The first body fixes the return type to integer or boolean for the whole file. Every guarantee must be boolean. Paradigm 0.2 has no loops, side effects, mutable storage or foreign calls.</p>`],
inheritance:['Inherited guarantees',`
<p>Every generation has one return expression. Generation 1 must declare a rule. Later generations can add rules. They automatically inherit all earlier ones, in order.</p>
<pre>rules(g) = rules(g − 1) + new_rules(g)

for every input x in the declared domain
  y = execute(body(g), x)
  require every rule in rules(g) to hold for (x, y)</pre>
<h3>What a passing check means</h3>
<p>The verifier visits each integer tuple in the Cartesian product of input ranges. With two inputs from 0 through 100, it executes 101 × 101 = 10,201 cases per generation. A tuple counts as one violation even if several rules fail. The report shows the first failure and skips later generations after rejection.</p>
<h3>An upgrade that resets a budget</h3>
<p>Choose <b>Budget reset</b>. The second generation checks only the new request. If 80 credits are already spent, a request for 40 must fail under a 100-credit cap. The new code approves it. Exactly 5,050 input pairs violate the inherited rule.</p>
<pre>// Restore the previous spending in gen 2
return amount &lt;= cap - spent</pre>
<h3>Choosing a strong rule</h3>
<p>A one-sided safety rule can allow a policy that rejects every request. Equality with the intended decision protects both approvals and rejections. A rule like <code>ensure true</code> protects nothing.</p>
<p>Each file defines its own history. Editing the original rules or input ranges changes what gets checked. Choose Set baseline before editing. Compare checks that the original tokens are intact and that you appended at least one generation.</p>`],
counterexamples:['Counterexamples',`
<p>Run <a href="#playground/reset">Budget reset</a> and select <b>Replay counterexample</b>. The verifier enumerates the first declared input fastest, so the earliest failure may differ from the one you expected.</p>
<pre>spent = 100
amount = 1
cap = 100

gen 1   100 + 1 &lt;= 100     false
gen 2         1 &lt;= 100     true</pre>
<h3>Read a rejection</h3>
<p>Generation 2 forgot the previous spending. The report identifies generation 1 as the source of the failed rule. For a request of size 1 there is one failing balance, for size 2 there are two, and so on. The sum from 1 through 100 is 5,050.</p>
<h3>Fix the expression</h3>
<p>Replace the second return statement with the line below. Keep the generation 1 guarantee intact. Run checks again and confirm that the violation count is zero.</p>
<pre>return amount &lt;= cap - spent</pre>
<h3>Trace a rule across three generations</h3>
<p>In <a href="#playground/access">Permissions</a>, generation 2 adds a pause rule. Generation 3 drops the pause check from its return expression. Set <code>signed</code>, <code>active</code> and <code>paused</code> to 1 in Run inputs. The last generation approves a paused request, violating the rule it inherited from generation 2.</p>`],
evolution:['Evolution engine',`
<p>Evolve is a deterministic, local search for simpler code. It starts with the last accepted expression tree and proposes smaller trees by replacing expressions with same-type children, removing double negation and rewriting comparisons with zero.</p>
<pre>// Seven instructions
return cap - spent - amount &gt;= 0

// Five instructions
return cap - spent &gt;= amount</pre>
<h3>Selection</h3>
<p>The engine tests shorter candidates against the previous output on every declared tuple. It discards output differences and arithmetic faults. The smallest matching candidate it finds is appended and the whole file is checked again. Instruction count measures this VM only.</p>
<p>The search considers up to 48 distinct rewrites with a 24-million-operation comparison budget. A search can finish without a new body. This does not establish optimality.</p>
<h3>Working with AI</h3>
<p>An external model can propose a different <code>gen</code> block. Choose <b>Set baseline</b>, append the proposed block and click <b>Compare</b>. Manually written and AI-generated blocks pass the same inherited rules. A manual change can deliberately change behavior where the rules allow it.</p>
<p>The built-in optimizer uses rewrite rules. This release makes no requests to an AI provider.</p>`],
vm:['Compiler and VM',`
<p>The lexer tracks source lines. A precedence parser builds typed expression trees and emits stack bytecode. The VM evaluates the return expression once per input and exposes its output to the rule programs.</p>
<pre>// spent + amount &lt;= cap
000   LOAD spent
001   LOAD amount
002   +
003   PUSH 100
004   &lt;=</pre>
<p><code>LOAD</code> reads an input. <code>PUSH</code> places a literal or resolved constant on the stack. <code>RESULT</code> supplies the current return value. Unary instructions consume one value. Binary instructions consume the right operand and then the left, and push one result.</p>
<h3>Inspection</h3>
<p>Use <b>Bytecode</b> to inspect a compilation, including each inherited rule and its origin. The operations count in Generation history refers to the body alone. Use <b>Run inputs</b> to inspect an individual tuple. This debugging view evaluates all bodies separately, even descendants of a rejected generation.</p>
<h3>Scope and limits</h3>
<p>Up to 8 inputs, 100,000 combinations, 32 generations, 1,600 tokens, 32,768 UTF-16 code units, 48 nested expression levels and 12 million scheduled instructions per verification. Narrow the ranges if a check exceeds the budget.</p>
<p>Paradigm checks finite, pure functions. External state such as prior spending must be provided as input. The verifier trusts the compiler and VM. Its browser check alone produces no independently verified theorem or evidence about compiled Solana bytecode, deployed accounts or off-chain behavior.</p>`],
model:['Inheritance in Lean',`
<p>An input can be a tuple such as <code>(spent, amount)</code>. A rule takes that tuple and the result of the current function, then returns a Boolean. The Lean definition checks every rule for every input in a list.</p>
<pre>def accepts (domain : List Input)
    (rules : List (Rule Input Output))
    (body : Input → Output) : Bool :=
  domain.all fun x =&gt; rules.all fun r =&gt; r x (body x)</pre>
<h3>Why old guarantees survive</h3>
<p>Appending a generation extends the rule list from <code>old</code> to <code>old ++ added</code>. If the new function passes the entire list, it passes every rule in the old list on that same domain. For any earlier ancestor, collect all additions since that ancestor into one list. The same argument applies.</p>
<p><code>Inheritance.lean</code> formalizes this implication for arbitrary input and output types. It assumes a total function and an unchanged domain. The JavaScript VM handles faults separately by rejecting the affected case.</p>

<h3>Rule preservation and equal outputs</h3>
<p>Suppose a rule only requires a result of at least zero. Returning 0 or 1 satisfies it. The <b>Evolve</b> command adds a stronger condition when selecting a rewrite. Every output must also match the previous generation. A programmer can make a larger change using an appended <code>gen</code> block.</p>
<details><summary>Read Inheritance.lean</summary><pre>import Std

/- Paradigm's rule inheritance model. A domain element may be a tuple.
   Successful evaluation is total in this model. -/
namespace Paradigm
variable {Input Output : Type}

abbrev Rule (I O : Type) := I → O → Bool

def accepts (domain : List Input) (rules : List (Rule Input Output))
    (body : Input → Output) : Bool :=
  domain.all fun x =&gt; rules.all fun r =&gt; r x (body x)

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

example : accepts [0, 1, 2] [fun x y =&gt; decide (x ≤ y)] (fun x : Nat =&gt; x + 1) = true := by
  decide

example : accepts [0, 1, 2] [fun x y =&gt; decide (x ≤ y)] (fun _ : Nat =&gt; (0 : Nat)) = false := by
  decide

end Paradigm
</pre></details>`],
proofs:['Lean 4 proofs',`
<p>Run the <a href="#playground/vault">spending-limit example</a>, press <b>Evolve</b>, then open the <b>Lean 4</b> tab. The generated proof script names each generation and inherited rule in a separate theorem. It includes a mapping from input names to fresh integer variables.</p>
<h3>Read a generated theorem</h3>
<p>Open the Lean 4 tab to inspect the translation. For the second generation of Vault, <code>gen_2_rule_1</code> connects the new calculation to the original policy. With <code>v0</code> for prior spending and <code>v1</code> for the request, its conclusion is</p>
<pre>100 - v0 - v1 ≥ 0 ↔ v0 + v1 ≤ 100</pre>
<p>The implication from left to right rules out approving a request above the cap. The reverse implication rules out incorrectly rejecting a valid request. Each variable also carries its declared lower and upper bounds.</p>
<h3>What Lean checks</h3>
<p>The translator lowers a supported expression to mathematical integers and propositions, substitutes the return expression into each rule and adds input bounds. It emits candidate proof scripts using the Lean 4 omega tactic. You can read and copy the generated text in the Policy Lab.</p>

<p>The translator requires a passing finite check. It supports linear integer arithmetic and logical operators. Division, remainder and products of variables are excluded. Tactic support is incomplete. Only a successful Lean run confirms a generated theorem. The model does not verify the compiler, JS runtime or deployed bytecode.</p>
<h3>The 64-bit challenge</h3>
<p>The browser evaluates the witness with BigInt and explicitly wraps the sum to 64 bits. Guard.lean models the short-circuit guard over natural numbers, for arbitrary non-negative inputs. The companion Rust function is a pure policy check suitable for calling from a Solana program. The caller must authenticate inputs and maintain account state. No compiled-program equivalence claim is made.</p>
<h3>Decision comparison</h3>
<p>On the <a href="#proofs">Lean 4 page</a>, choose Run comparison. Paradigm executes three example bodies for all combinations of spending and payment from 0 to 100. A second implementation uses exact integer sums to compute the expected outcomes. This lets you compare 30,603 decisions directly in your browser.</p>
<p>Read Lean reference shows the separate Lean definitions and theorems. The browser comparison runs JavaScript and does not execute Lean.</p>
<h3>Performance</h3>
<p>Benchmark warms up the current program, then shows the median of eleven complete verifier runs. The timer excludes compilation and waits between runs. Scheduled work sums body and rule lengths across the domain. Short-circuiting a failed rule can reduce actual work. The browser benchmark uses Paradigm instructions and wall time, independent of Solana compute units.</p>`],
review:['Review a rewrite',`
<p>Open <a href="#playground/vault">Spending limit</a> and run checks. If you made changes earlier, use Restore example to start with the original two generations.</p>
<h3>Keep a baseline</h3>
<p>Choose <b>Set baseline</b>. Paradigm keeps a copy of the accepted program in this tab. Each example has its own baseline. Reloading clears baselines and unsaved edits.</p>
<h3>Check a proposed change</h3>
<p>Choose <b>Evolve</b> to append a shorter equivalent function. Click <b>Compare</b>. The verifier checks that the earlier tokens are unchanged, allowing differences in comments and spaces. It then checks each generation, including the new one, over the full declared domain.</p>
<h3>Try moving the goalposts</h3>
<p>Change the original cap to 125. The edited program may still pass its own checks. Compare rejects the change because the earlier declaration differs from your baseline. Restore 100 and compare again.</p>
<h3>Read the report</h3>
<p>View report shows the source, domain size and a row for each generation. A rejected row includes the first failing input. A blocked row means an earlier generation failed. A report records what ran in this tab. It is unsigned.</p>`]
}
