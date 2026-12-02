from __future__ import annotations

import json
import re
from datetime import date
from pathlib import Path

from .config import get_data_dir

SLUG_PATTERN = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}$")
ALLOWED_EXTS = {"py", "ts", "js", "cpp", "java", "go", "rs"}

STARTER_TEMPLATES: dict[str, str] = {
    "py": (
        "def solve():\n"
        "    pass\n\n\n"
        'if __name__ == "__main__":\n'
        '    print("Ready to test")\n'
    ),
    "ts": "export function solve(): void {\n  // Implement solution\n}\n",
    "js": "function solve() {\n  // Implement solution\n}\n",
    "cpp": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n",
    "java": "class Solution {\n    public void solve() {\n    }\n}\n",
    "go": "package main\n\nfunc solve() {\n}\n",
    "rs": "pub fn solve() {\n}\n",
}


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    slug = re.sub(r"-{2,}", "-", slug)
    return slug[:80] or "untitled"


def validate_id(item_id: str) -> str:
    if not SLUG_PATTERN.match(item_id):
        raise ValueError(f"Invalid identifier: {item_id!r}")
    return item_id


def validate_ext(ext: str) -> str:
    cleaned = ext.lstrip(".").lower()
    if cleaned not in ALLOWED_EXTS:
        raise ValueError(f"Unsupported extension: {ext!r}")
    return cleaned


def default_problem_markdown(title: str, category: str) -> str:
    return (
        f"# {title}\n\n"
        f"Describe the problem statement here.\n\n"
        f"## Examples\n\n"
        f"### Example 1\n"
        f"```text\n"
        f"Input: \n"
        f"Output: \n"
        f"```\n\n"
        f"## Constraints\n"
        f"- \n\n"
        f"## Personal Notes & Approach\n\n"
        f"- Category: {category}\n"
        f"- Time complexity: \n"
        f"- Space complexity: \n"
    )


def default_design_markdown(title: str) -> str:
    return (
        f"# {title}\n\n"
        f"## 1. Functional Requirements\n"
        f"- \n\n"
        f"## 2. Non-Functional Requirements\n"
        f"- Availability, latency, consistency, and durability targets.\n\n"
        f"## 3. Capacity Estimation\n"
        f"- Traffic (QPS), storage, bandwidth, and cache sizing.\n\n"
        f"## 4. API Design\n"
        f"```http\n"
        f"POST /api/v1/resource\n"
        f"```\n\n"
        f"## 5. High-Level Architecture\n"
        f"```text\n"
        f"Client -> Load Balancer -> API Service -> Cache / Database\n"
        f"```\n\n"
        f"## 6. Trade-offs & Deep Dive\n"
        f"- Bottlenecks, failure modes, partitioning, and alternatives considered.\n"
    )


class LocalFileStore:
    def __init__(self, data_dir: Path | None = None) -> None:
        self.data_dir = (data_dir or get_data_dir()).resolve()
        self.dsa_dir = self.data_dir / "dsa"
        self.dsa_problems_dir = self.dsa_dir / "problems"
        self.dsa_solutions_dir = self.dsa_dir / "solutions"
        self.dsa_index_path = self.dsa_dir / "index.json"

        self.design_dir = self.data_dir / "system-design"
        self.design_notes_dir = self.design_dir / "notes"
        self.design_index_path = self.design_dir / "index.json"

        self._ensure_layout()

    def _ensure_layout(self) -> None:
        self.dsa_problems_dir.mkdir(parents=True, exist_ok=True)
        self.dsa_solutions_dir.mkdir(parents=True, exist_ok=True)
        self.design_notes_dir.mkdir(parents=True, exist_ok=True)

        if not self.dsa_index_path.exists():
            self._atomic_write_json(self.dsa_index_path, {"version": 1, "problems": []})
        if not self.design_index_path.exists():
            self._atomic_write_json(self.design_index_path, {"version": 1, "designs": []})

    @staticmethod
    def _atomic_write_text(path: Path, content: str) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(f".{path.name}.tmp")
        tmp.write_text(content, encoding="utf-8")
        tmp.replace(path)

    def _atomic_write_json(self, path: Path, payload: dict) -> None:
        self._atomic_write_text(path, json.dumps(payload, indent=2) + "\n")

    def _read_json(self, path: Path, fallback: dict) -> dict:
        if not path.exists():
            return fallback
        return json.loads(path.read_text(encoding="utf-8"))

    # --- DSA ---

    def list_dsa(self) -> list[dict]:
        data = self._read_json(self.dsa_index_path, {"version": 1, "problems": []})
        return data.get("problems", [])

    def _save_dsa_index(self, problems: list[dict]) -> None:
        self._atomic_write_json(self.dsa_index_path, {"version": 1, "problems": problems})

    def _unique_id(self, base_slug: str, existing_ids: set[str]) -> str:
        candidate = base_slug
        suffix = 2
        while candidate in existing_ids:
            candidate = f"{base_slug}-{suffix}"
            suffix += 1
        return candidate

    def get_dsa(self, problem_id: str) -> dict | None:
        pid = validate_id(problem_id)
        problems = self.list_dsa()
        meta = next((p for p in problems if p["id"] == pid), None)
        if not meta:
            return None

        md_path = self.dsa_problems_dir / f"{pid}.md"
        ext = validate_ext(meta.get("solution_ext", "py"))
        sol_path = self.dsa_solutions_dir / f"{pid}.{ext}"

        markdown = (
            md_path.read_text(encoding="utf-8")
            if md_path.exists()
            else default_problem_markdown(meta["title"], meta["category"])
        )
        solution_code = (
            sol_path.read_text(encoding="utf-8")
            if sol_path.exists()
            else STARTER_TEMPLATES.get(ext, "")
        )
        return {**meta, "markdown": markdown, "solution_code": solution_code}

    def create_dsa(
        self,
        title: str,
        category: str,
        difficulty: str,
        tags: list[str],
        solution_ext: str = "py",
        markdown: str | None = None,
        solution_code: str | None = None,
    ) -> dict:
        ext = validate_ext(solution_ext)
        problems = self.list_dsa()
        existing_ids = {p["id"] for p in problems}
        pid = self._unique_id(slugify(title), existing_ids)

        meta = {
            "id": pid,
            "title": title.strip(),
            "category": category.strip(),
            "difficulty": difficulty,
            "status": "todo",
            "last_practiced": None,
            "tags": [t.strip() for t in tags if t.strip()],
            "solution_ext": ext,
        }
        md_content = markdown if markdown is not None else default_problem_markdown(meta["title"], meta["category"])
        code_content = solution_code if solution_code is not None else STARTER_TEMPLATES.get(ext, "")

        self._atomic_write_text(self.dsa_problems_dir / f"{pid}.md", md_content)
        self._atomic_write_text(self.dsa_solutions_dir / f"{pid}.{ext}", code_content)

        problems.append(meta)
        self._save_dsa_index(problems)
        return {**meta, "markdown": md_content, "solution_code": code_content}

    def update_dsa_meta(self, problem_id: str, updates: dict) -> dict | None:
        pid = validate_id(problem_id)
        problems = self.list_dsa()
        for idx, item in enumerate(problems):
            if item["id"] == pid:
                merged = {**item}
                for key, val in updates.items():
                    if val is not None:
                        if key == "solution_ext":
                            val = validate_ext(val)
                        merged[key] = val
                if updates.get("status") in {"solved", "review"} and "last_practiced" not in updates:
                    merged["last_practiced"] = date.today().isoformat()
                problems[idx] = merged
                self._save_dsa_index(problems)
                return merged
        return None

    def save_dsa_markdown(self, problem_id: str, markdown: str) -> bool:
        pid = validate_id(problem_id)
        problems = self.list_dsa()
        if not any(p["id"] == pid for p in problems):
            return False
        self._atomic_write_text(self.dsa_problems_dir / f"{pid}.md", markdown)
        self.update_dsa_meta(pid, {"last_practiced": date.today().isoformat()})
        return True

    def save_dsa_solution(self, problem_id: str, code: str, ext: str | None = None) -> dict | None:
        pid = validate_id(problem_id)
        problems = self.list_dsa()
        meta = next((p for p in problems if p["id"] == pid), None)
        if not meta:
            return None
        target_ext = validate_ext(ext or meta.get("solution_ext", "py"))
        self._atomic_write_text(self.dsa_solutions_dir / f"{pid}.{target_ext}", code)
        updated = self.update_dsa_meta(
            pid,
            {"solution_ext": target_ext, "last_practiced": date.today().isoformat()},
        )
        return updated

    def delete_dsa(self, problem_id: str) -> bool:
        pid = validate_id(problem_id)
        problems = self.list_dsa()
        remaining = [p for p in problems if p["id"] != pid]
        if len(remaining) == len(problems):
            return False
        self._save_dsa_index(remaining)
        md_path = self.dsa_problems_dir / f"{pid}.md"
        if md_path.exists():
            md_path.unlink()
        for ext in ALLOWED_EXTS:
            sol_path = self.dsa_solutions_dir / f"{pid}.{ext}"
            if sol_path.exists():
                sol_path.unlink()
        return True

    # --- System Design ---

    def list_designs(self) -> list[dict]:
        data = self._read_json(self.design_index_path, {"version": 1, "designs": []})
        return data.get("designs", [])

    def _save_designs_index(self, designs: list[dict]) -> None:
        self._atomic_write_json(self.design_index_path, {"version": 1, "designs": designs})

    def get_design(self, design_id: str) -> dict | None:
        did = validate_id(design_id)
        designs = self.list_designs()
        meta = next((d for d in designs if d["id"] == did), None)
        if not meta:
            return None
        md_path = self.design_notes_dir / f"{did}.md"
        markdown = (
            md_path.read_text(encoding="utf-8")
            if md_path.exists()
            else default_design_markdown(meta["title"])
        )
        return {**meta, "markdown": markdown}

    def create_design(
        self,
        title: str,
        difficulty: str,
        tags: list[str],
        markdown: str | None = None,
    ) -> dict:
        designs = self.list_designs()
        existing_ids = {d["id"] for d in designs}
        did = self._unique_id(slugify(title), existing_ids)
        meta = {
            "id": did,
            "title": title.strip(),
            "difficulty": difficulty,
            "status": "todo",
            "last_practiced": None,
            "tags": [t.strip() for t in tags if t.strip()],
        }
        md_content = markdown if markdown is not None else default_design_markdown(meta["title"])
        self._atomic_write_text(self.design_notes_dir / f"{did}.md", md_content)
        designs.append(meta)
        self._save_designs_index(designs)
        return {**meta, "markdown": md_content}

    def update_design_meta(self, design_id: str, updates: dict) -> dict | None:
        did = validate_id(design_id)
        designs = self.list_designs()
        for idx, item in enumerate(designs):
            if item["id"] == did:
                merged = {**item}
                for key, val in updates.items():
                    if val is not None:
                        merged[key] = val
                if updates.get("status") in {"solved", "review"} and "last_practiced" not in updates:
                    merged["last_practiced"] = date.today().isoformat()
                designs[idx] = merged
                self._save_designs_index(designs)
                return merged
        return None

    def save_design_notes(self, design_id: str, markdown: str) -> bool:
        did = validate_id(design_id)
        designs = self.list_designs()
        if not any(d["id"] == did for d in designs):
            return False
        self._atomic_write_text(self.design_notes_dir / f"{did}.md", markdown)
        self.update_design_meta(did, {"last_practiced": date.today().isoformat()})
        return True

    def delete_design(self, design_id: str) -> bool:
        did = validate_id(design_id)
        designs = self.list_designs()
        remaining = [d for d in designs if d["id"] != did]
        if len(remaining) == len(designs):
            return False
        self._save_designs_index(remaining)
        md_path = self.design_notes_dir / f"{did}.md"
        if md_path.exists():
            md_path.unlink()
        return True
