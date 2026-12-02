from __future__ import annotations

import subprocess
import sys
import tempfile
import time
from pathlib import Path

MAX_OUTPUT_CHARS = 32_768


def _truncate(text: str) -> str:
    if len(text) <= MAX_OUTPUT_CHARS:
        return text
    return text[:MAX_OUTPUT_CHARS] + "\n... [output truncated at 32 KB]"


def run_python_snippet(code: str, timeout_seconds: float = 5.0) -> dict:
    """Execute a local Python snippet in an isolated subprocess with a strict timeout."""
    started = time.perf_counter()
    with tempfile.TemporaryDirectory(prefix="interviewready_run_") as tmp_dir:
        script_path = Path(tmp_dir) / "solution.py"
        script_path.write_text(code, encoding="utf-8")

        try:
            proc = subprocess.run(
                [sys.executable, "-I", str(script_path)],
                cwd=tmp_dir,
                capture_output=True,
                text=True,
                timeout=timeout_seconds,
                check=False,
            )
            duration_ms = int((time.perf_counter() - started) * 1000)
            return {
                "exit_code": proc.returncode,
                "stdout": _truncate(proc.stdout),
                "stderr": _truncate(proc.stderr),
                "timed_out": False,
                "duration_ms": duration_ms,
            }
        except subprocess.TimeoutExpired as exc:
            duration_ms = int((time.perf_counter() - started) * 1000)
            stdout = exc.stdout.decode("utf-8", errors="replace") if isinstance(exc.stdout, bytes) else (exc.stdout or "")
            stderr = exc.stderr.decode("utf-8", errors="replace") if isinstance(exc.stderr, bytes) else (exc.stderr or "")
            return {
                "exit_code": -1,
                "stdout": _truncate(stdout),
                "stderr": _truncate(
                    (stderr + f"\nExecution timed out after {timeout_seconds:.1f}s.").strip()
                ),
                "timed_out": True,
                "duration_ms": duration_ms,
            }
