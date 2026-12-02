# Container With Most Water

You are given an integer array `height` of length `n`. There are `n` vertical lines drawn such that the two endpoints of the `i`-th line are `(i, 0)` and `(i, height[i])`.

Find two lines that together with the x-axis form a container, such that the container contains the most water.

Return the maximum amount of water a container can store. Notice that you may not slant the container.

## Examples

### Example 1
```text
Input: height = [1, 8, 6, 2, 5, 4, 8, 3, 7]
Output: 49
Explanation: The vertical lines at index 1 (height 8) and index 8 (height 7) hold 7 * (8 - 1) = 49.
```

### Example 2
```text
Input: height = [1, 1]
Output: 1
```

## Constraints
- `n == height.length`
- `2 <= n <= 10^5`
- `0 <= height[i] <= 10^4`

## Personal Notes & Approach

- Start with two pointers at opposite ends (`left = 0`, `right = len(height) - 1`).
- Why move the shorter wall inward? Moving the taller wall can only decrease width while height remains bounded by the shorter wall.
- Target: `O(n)` time, `O(1)` space.
