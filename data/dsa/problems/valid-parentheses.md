# Valid Parentheses

Given a string `s` containing just the characters `'('`, `')'`, `'{'`, `'}'`, `'['` and `']'`, determine if the input string is valid.

An input string is valid if:
1. Open brackets must be closed by the same type of brackets.
2. Open brackets must be closed in the correct order.
3. Every close bracket has a corresponding open bracket of the same type.

## Examples

### Example 1
```text
Input: s = "()"
Output: true
```

### Example 2
```text
Input: s = "()[]{}"
Output: true
```

### Example 3
```text
Input: s = "(]"
Output: false
```

## Constraints
- `1 <= s.length <= 10^4`
- `s` consists of parentheses only: `'()[]{}'`.

## Personal Notes & Approach

- Use a stack to store expected closing brackets (or open brackets mapped via a lookup dict).
- Early exit if `len(s)` is odd.
- At the end, the string is valid only if the stack is completely empty.
- **Time complexity:** `O(n)`
- **Space complexity:** `O(n)`
