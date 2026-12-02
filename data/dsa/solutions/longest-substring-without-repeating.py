def length_of_longest_substring(s: str) -> int:
    # TODO: Implement O(n) sliding window solution
    raise NotImplementedError("Implement length_of_longest_substring")


if __name__ == "__main__":
    assert length_of_longest_substring("abcabcbb") == 3
    assert length_of_longest_substring("bbbbb") == 1
    assert length_of_longest_substring("pwwkew") == 3
    assert length_of_longest_substring("") == 0
    print("All Longest Substring tests passed.")
