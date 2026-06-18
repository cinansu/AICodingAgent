import subprocess
import tempfile
import os

code = """public class Test {
    public static void main(String[] args) {
        System.out.println("Hello from Java!");
    }
}"""

with tempfile.TemporaryDirectory() as work:
    source_file = os.path.join(work, "Test.java")
    with open(source_file, 'w', encoding='utf-8') as f:
        f.write(code)
    
    print(f"Source file: {source_file}")
    
    # Compile
    compile_result = subprocess.run(
        ['javac', '-encoding', 'UTF-8', 'Test.java'],
        cwd=work,
        capture_output=True,
        text=True
    )
    
    print(f"Compile return code: {compile_result.returncode}")
    print(f"Compile stdout: {repr(compile_result.stdout)}")
    print(f"Compile stderr: {repr(compile_result.stderr)}")
    
    if compile_result.returncode == 0:
        # Run
        run_result = subprocess.run(
            ['java', 'Test'],
            cwd=work,
            capture_output=True,
            text=True
        )
        print(f"Run return code: {run_result.returncode}")
        print(f"Run stdout: {repr(run_result.stdout)}")
        print(f"Run stderr: {repr(run_result.stderr)}")