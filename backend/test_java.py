import requests
import sys

code = """public class Test {
    public static void main(String[] args) {
        System.out.println("Hello from Java!");
    }
}"""

response = requests.post(
    'http://localhost:8000/api/run',
    json={'language': 'java', 'code': code}
)

result = response.json()
success = result.get("success")
retcode = result.get("returncode")
output = result.get("output", "")

print(f"Success: {success}", file=sys.stderr)
print(f"Return code: {retcode}", file=sys.stderr)
print(f"Time: {result.get('execution_time_ms')} ms", file=sys.stderr)

try:
    print(f"Output: {output}", file=sys.stderr)
except:
    print(f"Output bytes: {repr(output.encode('utf-8'))}", file=sys.stderr)