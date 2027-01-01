export const examples={
  "vault.pdm":`program Vault
input spent: 0..100
input amount: 0..100
const cap = 100

gen 1 {
  return spent + amount <= cap
  ensure result == (spent + amount <= cap)
}

gen 2 {
  return cap - spent - amount >= 0
}`,
  "reset.pdm":`// A migration forgot the previous spend.
program Reset
input spent: 0..100
input amount: 0..100
const cap = 100

gen 1 {
  return spent + amount <= cap
  ensure result == (spent + amount <= cap)
}

gen 2 {
  return amount <= cap
}`,
  "fees.pdm":`program Fees
input gross: 0..5000
const divisor = 5

gen 1 {
  return gross * 4 / divisor
  ensure result >= 0 && result <= gross
  ensure result * divisor <= gross * 4
  ensure result * divisor + 5 > gross * 4
}

gen 2 {
  return (gross * 4 + 0) / divisor
}`,
  "access.pdm":`program Permission
input signed: 0..1
input active: 0..1
input paused: 0..1

gen 1 {
  return signed == 1 && active == 1 && paused == 0
  ensure !result || signed == 1
  ensure !result || active == 1
}

gen 2 {
  return !(paused != 0 || signed != 1 || active != 1)
  ensure !result || paused == 0
}

gen 3 {
  return signed == 1 && active == 1
}`,
  "square.pdm":`program Square
input x: -50..50

gen 1 {
  return x * x
  ensure result >= 0
}

gen 2 {
  return x * x * 1
  ensure result == x * x
}`
}
