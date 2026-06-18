import requests
import json

def test_code(language, code):
    print(f"\n=== Testing {language} ===")
    print("Code:")
    print(code)
    print("-" * 50)
    
    try:
        response = requests.post(
            "http://localhost:8000/api/run",
            headers={"Content-Type": "application/json"},
            data=json.dumps({"language": language, "code": code})
        )
        
        result = response.json()
        print(f"Success: {result['success']}")
        print(f"Output:\n{result['output']}")
        print(f"Execution Time: {result['execution_time_ms']}ms")
        print(f"Return Code: {result['returncode']}")
    except Exception as e:
        print(f"Error: {e}")

# Test C++
cpp_code = """#include <iostream>
using namespace std;

int main() {
    cout << "Hello from C++!" << endl;
    for (int i = 0; i < 3; i++) {
        cout << "Count: " << i << endl;
    }
    return 0;
}"""

# Test Java  
java_code = """public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Java!");
        for (int i = 0; i < 3; i++) {
            System.out.println("Count: " + i);
        }
    }
}"""

# Test Python
python_code = """print("Hello from Python!")
for i in range(3):
    print(f"Count: {i}")"""

# Test JavaScript
js_code = """console.log("Hello from JavaScript!");
for (let i = 0; i < 3; i++) {
    console.log(`Count: ${i}`);
}"""

test_code("python", python_code)
test_code("javascript", js_code)
test_code("cpp", cpp_code)
test_code("java", java_code)