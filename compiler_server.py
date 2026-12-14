"""Serve Ohmic and compile code on the same computer."""
import argparse
import base64
import json
import os
import re
import shutil
import signal
import subprocess
import tempfile
import threading
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
COMPILE_PATH = "/api/compile"
MAX_REQUEST = 256 * 1024
BUILD_TIMEOUT = 180
FQBN = "arduino:avr:uno"
BOARD_NAME = "Arduino Uno"
IDE_CLI = Path("/Applications/Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli")
DIAGNOSTIC = re.compile(r"(?:^|[/\\])sketch\.ino:(\d+):(?:(\d+):)?\s*(warning|(?:fatal )?error):\s*(.+)")
SKETCH_LINE = re.compile(r"(?:^|[/\\])sketch\.ino:(\d+)(?:\s|$)")
INSTRUCTION = re.compile(r"^\s*([\da-f]+):\s+[\da-f]{2}\s", re.IGNORECASE)


def arduino_cli():
    override = os.environ.get("OHMIC_ARDUINO_CLI")
    if override:
        return shutil.which(override)
    return shutil.which("arduino-cli") or shutil.which(str(IDE_CLI))


def diagnostics(log):
    results = []
    for entry in log.splitlines():
        match = DIAGNOSTIC.search(entry)
        if match:
            line, column, level, message = match.groups()
            item = {"line": int(line), "column": int(column or 0), "level": level, "message": message}
            if item not in results:
                results.append(item)
            if len(results) == 30:
                break
    return results


def run_build(command):
    use_process_group = os.name == "posix"
    with subprocess.Popen(
        command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace",
        start_new_session=use_process_group,
    ) as process:
        try:
            log, _ = process.communicate(timeout=BUILD_TIMEOUT)
        except subprocess.TimeoutExpired:
            if use_process_group:
                try:
                    os.killpg(process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
            else:
                process.kill()
            process.communicate()
            raise
    return process.returncode, log


def source_lines(build, elf):
    properties = (build.get("builder_result") or {}).get("build_properties") or []
    compiler_path = next((item.split("=", 1)[1] for item in properties if item.startswith("compiler.path=")), None)
    if not compiler_path:
        return {}
    tool = Path(compiler_path) / ("avr-objdump.exe" if os.name == "nt" else "avr-objdump")
    try:
        output = subprocess.run(
            [str(tool), "-d", "-l", str(elf)], check=True, capture_output=True,
            text=True, encoding="utf-8", errors="replace", timeout=8,
        ).stdout
    except (OSError, subprocess.SubprocessError):
        return {}
    lines = {}
    current_line = None
    for entry in output.splitlines():
        if entry.startswith(("/", "\\")) or re.match(r"^[A-Za-z]:[\\/]", entry):
            match = SKETCH_LINE.search(entry)
            current_line = int(match[1]) if match else None
        elif not entry.startswith((" ", "\t")) and entry.endswith(":"):
            current_line = None
        elif current_line:
            instruction = INSTRUCTION.match(entry)
            if instruction:
                lines[int(instruction[1], 16)] = current_line
    return lines


def build_sketch(source):
    cli = arduino_cli()
    if not cli:
        return {"status": "unavailable", "target": BOARD_NAME,
                "message": "Arduino CLI를 설치하거나 OHMIC_ARDUINO_CLI에 실행 파일 경로를 넣어 주세요."}

    with tempfile.TemporaryDirectory(prefix="ohmic-compile-") as directory:
        root = Path(directory).resolve()
        sketch = root / "sketch"
        sketch.mkdir()
        (sketch / "sketch.ino").write_text(source, encoding="utf-8")
        output = root / "output"
        command = [
            cli, "compile", "--fqbn", FQBN, "--jobs", "2", "--json",
            "--build-property", "compiler.cpp.extra_flags=-fno-lto",
            "--output-dir", str(output), str(sketch),
        ]
        try:
            exit_code, log = run_build(command)
        except subprocess.TimeoutExpired:
            return {"status": "timeout", "target": BOARD_NAME}
        except OSError:
            return {"status": "unavailable", "target": BOARD_NAME,
                    "message": "Arduino CLI를 실행하지 못했어요. 실행 파일 경로와 권한을 확인해 주세요."}

        try:
            build = json.loads(log)
            log = "\n".join(build.get(key) or "" for key in ("compiler_out", "compiler_err", "error"))
        except (ValueError, AttributeError, TypeError):
            build = {}
        issues = diagnostics(log)
        log = log.replace(str(sketch) + os.sep, "").replace(str(root) + os.sep, "").strip()
        result = {
            "status": "ok" if exit_code == 0 else "failed",
            "target": BOARD_NAME,
            "diagnostics": issues,
            "log": log if len(log) <= 32000 else log[:8000] + "\n…\n" + log[-24000:],
        }
        hex_file = output / "sketch.ino.hex"
        if exit_code == 0 and hex_file.is_file() and 0 < hex_file.stat().st_size <= 1024 * 1024:
            result["firmware"] = base64.b64encode(hex_file.read_bytes()).decode("ascii")
            result["sourceLines"] = source_lines(build, output / "sketch.ino.elf")
        elif re.search(r"platform not installed|(?:platform|core) .+ not found", log, re.IGNORECASE):
            result["status"] = "unavailable"
            result["message"] = "arduino:avr 보드 패키지를 Arduino CLI나 Arduino IDE에 설치해 주세요."
        return result


class CompilerHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    @property
    def host(self):
        return f"{HOST}:{self.server.server_port}"

    def send_head(self):
        if self.headers.get("Host") != self.host:
            self.send_error(HTTPStatus.FORBIDDEN)
            return None
        if self.path == "/":
            self.path = "/Ohmic.html"
        target = Path(self.translate_path(self.path)).resolve()
        if target != ROOT / "Ohmic.html" and not ((ROOT / "src") in target.parents and target.is_file()):
            self.send_error(HTTPStatus.NOT_FOUND)
            return None
        return super().send_head()

    def reply(self, status, body):
        payload = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_POST(self):
        if self.headers.get("Host") != self.host or self.headers.get("Origin") != f"http://{self.host}":
            self.reply(HTTPStatus.FORBIDDEN, {"message": "Ohmic을 컴파일러 주소에서 열어 주세요."})
            return
        if urlsplit(self.path).path != COMPILE_PATH:
            self.reply(HTTPStatus.NOT_FOUND, {"message": "요청한 기능을 찾을 수 없어요."})
            return
        if self.headers.get_content_type() != "application/json":
            self.reply(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, {"message": "컴파일 요청 형식이 올바르지 않아요."})
            return
        length = self.headers.get("Content-Length", "")
        if not re.fullmatch(r"[0-9]{1,7}", length) or not 0 < int(length) <= MAX_REQUEST:
            self.reply(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"message": "코드가 비었거나 256KB를 넘어요."})
            return
        try:
            data = json.loads(self.rfile.read(int(length)))
            board, source = data["board"], data["source"]
            if board != "arduino" or not isinstance(source, str) or not source.strip():
                raise ValueError
            source.encode("utf-8")
        except (ValueError, KeyError, TypeError):
            self.reply(HTTPStatus.BAD_REQUEST, {"message": "보드와 코드를 확인해 주세요."})
            return

        if not self.server.build_lock.acquire(blocking=False):
            self.reply(HTTPStatus.SERVICE_UNAVAILABLE, {"message": "다른 스케치를 컴파일 중이에요. 잠시 후 다시 시도해 주세요."})
            return
        try:
            result = build_sketch(source)
        finally:
            self.server.build_lock.release()
        self.reply(HTTPStatus.OK, result)


class CompilerServer(ThreadingHTTPServer):
    def __init__(self, port):
        self.build_lock = threading.Lock()
        super().__init__((HOST, port), CompilerHandler)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    try:
        with CompilerServer(args.port) as server:
            print(f"Ohmic 컴파일러 · http://{HOST}:{server.server_port}/", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
    except OSError as error:
        parser.exit(1, f"Ohmic 컴파일러를 열지 못했어요: {error}\n")


if __name__ == "__main__":
    main()
