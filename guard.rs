#![no_std]
// Pure Rust policy helper. Validate accounts, authority and state elsewhere.
pub fn allows(spent: u64, amount: u64, cap: u64) -> bool {
    spent <= cap && amount <= cap - spent
}
#[cfg(test)]
mod tests {
    use super::allows;
    #[test]
    fn boundaries() {
        for &a in &[0,1,80,100,u64::MAX-1,u64::MAX] {
            for &b in &[0,1,20,40,u64::MAX] {
                for &c in &[0,1,100,u64::MAX] {
                    assert_eq!(allows(a,b,c), a as u128 + b as u128 <= c as u128);
                }
            }
        }
    }
}
