# Group Anagrams

Given an array of strings `strs`, group the **anagrams** together. You can return the answer in any order.

An anagram is a word or phrase formed by rearranging the letters of a different word or phrase, using all the original letters exactly once.

## Examples

### Example 1
```text
Input: strs = ["eat", "tea", "tan", "ate", "nat", "bat"]
Output: [["bat"], ["nat", "tan"], ["ate", "eat", "tea"]]
```

### Example 2
```text
Input: strs = [""]
Output: [[""]]
```

### Example 3
```text
Input: strs = ["a"]
Output: [["a"]]
```

## Constraints
- `1 <= strs.length <= 10^4`
- `0 <= strs[i].length <= 100`
- `strs[i]` consists of lowercase English letters.

## Personal Notes & Approach

- Using sorted string as key takes `O(n * k log k)`.
- Optimal approach: use a 26-length character frequency tuple as the dictionary key to achieve `O(n * k)` time where `k` is max string length.
- Revisit edge cases with empty strings and Unicode if follow-up removes the lowercase-ASCII constraint.
