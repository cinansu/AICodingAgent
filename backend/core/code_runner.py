"""多语言代码执行引擎 - 支持 Python / JavaScript / Java / C++ 编译运行"""

import os
import sys
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Optional, Dict, Any


class CodeRunner:
    """代码执行引擎 - 使用系统本地编译器运行代码"""

    MAX_EXECUTION_TIME = 15
    MAX_MEMORY_MB = 512
    TEMP_DIR_PREFIX = "code_exec_"

    def __init__(self) -> None:
        self.temp_dirs: list[str] = []

    def _cleanup(self) -> None:
        for d in self.temp_dirs:
            try:
                if os.path.exists(d):
                    shutil.rmtree(d, ignore_errors=True)
            except Exception:
                pass

    def _make_workdir(self) -> str:
        work = tempfile.mkdtemp(prefix=self.TEMP_DIR_PREFIX)
        self.temp_dirs.append(work)
        return work

    def _run_command(
        self,
        cmd: list[str],
        cwd: Optional[str] = None,
        env: Optional[Dict[str, str]] = None,
        timeout: int = MAX_EXECUTION_TIME,
    ) -> Dict[str, Any]:
        """统一执行子进程并捕获 stdout / stderr / 退出码"""
        merged_env = os.environ.copy()
        if env:
            merged_env.update(env)

        try:
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=timeout,
                cwd=cwd,
                env=merged_env,
            )

            if result.returncode == 9009 and sys.platform.startswith("win"):
                hint = (
                    "\n[系统提示] Windows 错误码 9009：找不到该命令。常见原因：\n"
                    "  1. 对应语言解释器/编译器未安装或未添加到系统 PATH。\n"
                    "  2. Windows Store 的 python 别名被系统安全策略拦截。\n"
                    "请检查环境后重启后端服务。"
                )
                return {
                    "success": False,
                    "returncode": 9009,
                    "stdout": result.stdout or "",
                    "stderr": (result.stderr or "") + hint,
                    "timed_out": False,
                }

            return {
                "success": result.returncode == 0,
                "returncode": result.returncode,
                "stdout": result.stdout or "",
                "stderr": result.stderr or "",
                "timed_out": False,
            }
        except subprocess.TimeoutExpired as e:
            return {
                "success": False,
                "returncode": -1,
                "stdout": (e.stdout.decode(errors="replace") if isinstance(e.stdout, bytes) else (e.stdout or "")),
                "stderr": f"\n执行超时：已超过 {timeout} 秒\n" + (e.stderr.decode(errors="replace") if isinstance(e.stderr, bytes) else (e.stderr or "")),
                "timed_out": True,
            }
        except FileNotFoundError as e:
            return {
                "success": False,
                "returncode": -2,
                "stdout": "",
                "stderr": f"未找到编译器/解释器：{e.filename}\n请确保已安装对应语言环境并将其添加到系统 PATH。",
                "timed_out": False,
            }
        except PermissionError:
            return {
                "success": False,
                "returncode": -3,
                "stdout": "",
                "stderr": "权限不足，无法执行编译命令。请检查文件权限。",
                "timed_out": False,
            }
        except Exception as e:
            return {
                "success": False,
                "returncode": -4,
                "stdout": "",
                "stderr": f"执行过程中发生未知错误: {type(e).__name__}: {e}",
                "timed_out": False,
            }

    # ---------------- Python ----------------

    def _find_python(self) -> str:
        """优先使用运行当前后端的 Python 解释器（避免 Windows 上 python 被 Store 重定向到 9009 错误）。"""
        candidates = [
            sys.executable,
            shutil.which("python3"),
            shutil.which("python"),
            shutil.which("py"),
        ]
        for c in candidates:
            if c and os.path.isfile(c) and os.access(c, os.X_OK):
                return c
        return "python"

    def run_python(self, code: str) -> Dict[str, Any]:
        """执行 Python 代码。"""
        python_bin = self._find_python()
        work = self._make_workdir()
        source_file = os.path.join(work, "main.py")
        Path(source_file).write_text(code, encoding="utf-8")
        
        env = os.environ.copy()
        env["PYTHONIOENCODING"] = "utf-8"
        env["PYTHONUTF8"] = "1"
        
        return self._run_command([python_bin, "-u", source_file], cwd=work, env=env)

    # ---------------- JavaScript / Node ----------------

    def run_javascript(self, code: str) -> Dict[str, Any]:
        """执行 JavaScript / Node.js 代码。"""
        node_bin = "node"
        if not shutil.which(node_bin):
            return {
                "success": False,
                "returncode": -2,
                "stdout": "",
                "stderr": "未找到 node 可执行文件。请先安装 Node.js 并添加到系统 PATH。",
                "timed_out": False,
            }
        work = self._make_workdir()
        source_file = os.path.join(work, "main.js")
        Path(source_file).write_text(code, encoding="utf-8")
        return self._run_command([node_bin, source_file], cwd=work)

    # ---------------- Java ----------------

    def run_java(self, code: str) -> Dict[str, Any]:
        """编译并运行 Java 代码。自动从代码中解析 public class 名。"""
        javac_bin = shutil.which("javac")
        java_bin = shutil.which("java")
        if not javac_bin or not java_bin:
            return {
                "success": False,
                "returncode": -2,
                "stdout": "",
                "stderr": "未找到 javac 或 java。请先安装 JDK 并添加到系统 PATH。",
                "timed_out": False,
            }

        work = self._make_workdir()
        class_name = "Main"
        for line in code.splitlines():
            stripped = line.strip()
            if stripped.startswith("public class"):
                parts = stripped.split()
                if len(parts) >= 3:
                    class_name = parts[2].rstrip("{").strip()
                    break
            elif stripped.startswith("class"):
                parts = stripped.split()
                if len(parts) >= 2:
                    class_name = parts[1].rstrip("{").strip()

        source_file = os.path.join(work, f"{class_name}.java")
        Path(source_file).write_text(code, encoding="utf-8")

        compile_result = self._run_command(
            [javac_bin, "-encoding", "UTF-8", f"{class_name}.java"], cwd=work
        )
        if not compile_result["success"]:
            return {
                "success": False,
                "returncode": compile_result["returncode"],
                "stdout": (compile_result["stdout"] or "") + "\n--- 编译输出 ---\n" + (compile_result["stderr"] or ""),
                "stderr": compile_result["stderr"] or "",
                "timed_out": compile_result["timed_out"],
            }

        run_env = os.environ.copy()
        run_env["CLASSPATH"] = work

        run_result = self._run_command([java_bin, class_name], cwd=work, env=run_env)
        
        if run_result["returncode"] == 3221225786:
            run_result["stderr"] = (run_result["stderr"] or "") + "\n[系统提示] Windows 错误码 3221225786：Java 运行时异常。可能原因：\n  - Java 版本不兼容（请使用 JDK 17+）\n  - 类路径设置问题\n  - 系统资源不足"

        return {
            "success": run_result["success"],
            "returncode": run_result["returncode"],
            "stdout": (compile_result["stdout"] or "") + (run_result["stdout"] or ""),
            "stderr": ("\n--- 运行输出 ---\n" if compile_result["stderr"] else "") + (run_result["stderr"] or ""),
            "timed_out": run_result["timed_out"],
        }

    # ---------------- C++ / C ----------------

    def run_cpp(self, code: str) -> Dict[str, Any]:
        """编译并运行 C++ 代码。尝试 g++，失败则尝试 clang++。"""
        compilers = []
        for candidate in ("g++", "clang++"):
            compiler_path = shutil.which(candidate)
            if compiler_path:
                compilers.append((candidate, compiler_path))

        if not compilers:
            return {
                "success": False,
                "returncode": -2,
                "stdout": "",
                "stderr": "未找到 g++ 或 clang++ 编译器。请先安装 GCC / MinGW 或 LLVM/Clang。\n\n安装建议：\n- MinGW-w64: https://sourceforge.net/projects/mingw-w64/\n- LLVM/Clang: https://llvm.org/builds/\n安装后请确保将 bin 目录添加到系统 PATH。",
                "timed_out": False,
            }

        work = self._make_workdir()
        source_file = os.path.join(work, "main.cpp")
        Path(source_file).write_text(code, encoding="utf-8")

        exe_name = "main.exe" if sys.platform == "win32" else "main"
        exe_path = os.path.join(work, exe_name)

        last_error = None
        compile_timeout = self.MAX_EXECUTION_TIME // 2
        for compiler, compiler_path in compilers:
            env = os.environ.copy()
            env["PATH"] = os.environ.get("PATH", "")
            
            compile_result = self._run_command(
                [compiler_path, "-std=c++17", "-O2", "main.cpp", "-o", exe_name], 
                cwd=work,
                env=env,
                timeout=compile_timeout
            )
            if compile_result["success"]:
                break
            last_error = compile_result
        else:
            self._cleanup()
            return {
                "success": False,
                "returncode": last_error["returncode"] if last_error else -1,
                "stdout": last_error["stdout"] if last_error else "",
                "stderr": (last_error["stderr"] if last_error else "编译失败") + "\n\n编译错误提示：\n- 请确保安装了 MinGW 或 LLVM/Clang\n- 确保编译器已添加到系统 PATH\n- 检查代码是否有语法错误",
                "timed_out": last_error["timed_out"] if last_error else False,
            }

        run_timeout = self.MAX_EXECUTION_TIME - compile_timeout
        run_result = self._run_command([exe_path], cwd=work, timeout=run_timeout)
        
        return {
            "success": run_result["success"],
            "returncode": run_result["returncode"],
            "stdout": run_result["stdout"] or "",
            "stderr": run_result["stderr"] or "",
            "timed_out": run_result["timed_out"],
        }

    # ---------------- Dispatch ----------------

    def run(self, language: str, code: str) -> Dict[str, Any]:
        """根据语言分发执行。"""
        lang = (language or "").strip().lower()
        start = time.time()

        if lang in ("python", "py"):
            raw = self.run_python(code)
        elif lang in ("javascript", "js", "node", "nodejs"):
            raw = self.run_javascript(code)
        elif lang == "java":
            raw = self.run_java(code)
        elif lang in ("cpp", "c++", "cxx", "cc"):
            raw = self.run_cpp(code)
        else:
            self._cleanup()
            return {
                "success": False,
                "output": f"不支持的语言: {language}。当前支持 python / javascript / java / cpp。",
                "execution_time_ms": 0,
            }

        elapsed_ms = int((time.time() - start) * 1000)
        is_success = raw.get("success", False)
        rc = raw.get("returncode", -1)

        output_parts: list[str] = []
        if raw.get("stdout"):
            output_parts.append(raw["stdout"])
        if raw.get("stderr"):
            output_parts.append(raw["stderr"])
        if raw.get("timed_out"):
            output_parts.append(f"[执行超时 - 最大允许 {self.MAX_EXECUTION_TIME} 秒]")

        output = "\n".join([p for p in output_parts if p]).strip()

        if not output:
            if is_success:
                output = "(代码执行成功，无输出)"
            else:
                output = f"(代码执行失败，退出码: {rc}。请检查语言环境是否正确安装)"

        self._cleanup()
        return {
            "success": is_success,
            "output": output,
            "execution_time_ms": elapsed_ms,
            "returncode": rc,
        }
