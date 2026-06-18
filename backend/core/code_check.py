import subprocess
import os
from typing import Dict, Any, List

class CodeChecker:
    def __init__(self):
        pass
    
    def check_python(self, file_path: str) -> Dict[str, Any]:
        """检查Python代码"""
        try:
            result = subprocess.run(
                ['python', '-m', 'py_compile', file_path],
                capture_output=True,
                text=True
            )
            
            if result.returncode == 0:
                return {
                    "success": True,
                    "message": "Syntax OK",
                    "errors": []
                }
            else:
                return {
                    "success": False,
                    "message": "Syntax error",
                    "errors": [result.stderr.strip()]
                }
        except Exception as e:
            return {
                "success": False,
                "message": f"Error checking Python code: {str(e)}",
                "errors": []
            }
    
    def check_javascript(self, file_path: str) -> Dict[str, Any]:
        """检查JavaScript代码"""
        try:
            result = subprocess.run(
                ['node', '--check', file_path],
                capture_output=True,
                text=True
            )
            
            if result.returncode == 0:
                return {
                    "success": True,
                    "message": "Syntax OK",
                    "errors": []
                }
            else:
                return {
                    "success": False,
                    "message": "Syntax error",
                    "errors": [result.stderr.strip()]
                }
        except Exception as e:
            return {
                "success": False,
                "message": f"Error checking JavaScript code: {str(e)}",
                "errors": []
            }
    
    def check_java(self, file_path: str) -> Dict[str, Any]:
        """检查Java代码"""
        try:
            result = subprocess.run(
                ['javac', '-d', '/tmp', file_path],
                capture_output=True,
                text=True
            )
            
            if result.returncode == 0:
                return {
                    "success": True,
                    "message": "Compilation OK",
                    "errors": []
                }
            else:
                return {
                    "success": False,
                    "message": "Compilation error",
                    "errors": [result.stderr.strip()]
                }
        except Exception as e:
            return {
                "success": False,
                "message": f"Error checking Java code: {str(e)}",
                "errors": []
            }
    
    def check_typescript(self, file_path: str) -> Dict[str, Any]:
        """检查TypeScript代码"""
        try:
            result = subprocess.run(
                ['npx', 'tsc', '--noEmit', file_path],
                capture_output=True,
                text=True
            )
            
            if result.returncode == 0:
                return {
                    "success": True,
                    "message": "TypeScript OK",
                    "errors": []
                }
            else:
                return {
                    "success": False,
                    "message": "TypeScript error",
                    "errors": [result.stderr.strip()]
                }
        except Exception as e:
            return {
                "success": False,
                "message": f"Error checking TypeScript code: {str(e)}",
                "errors": []
            }
    
    def check_file(self, file_path: str) -> Dict[str, Any]:
        """根据文件扩展名检查代码"""
        ext = file_path.lower().split('.')[-1]
        
        if ext == 'py':
            return self.check_python(file_path)
        elif ext == 'js':
            return self.check_javascript(file_path)
        elif ext == 'java':
            return self.check_java(file_path)
        elif ext == 'ts':
            return self.check_typescript(file_path)
        else:
            return {
                "success": True,
                "message": f"No checker available for .{ext} files",
                "errors": []
            }
    
    def check_project(self, project_dir: str) -> Dict[str, Any]:
        """检查整个项目"""
        results = []
        total_files = 0
        success_count = 0
        
        for root, dirs, files in os.walk(project_dir):
            for file in files:
                file_path = os.path.join(root, file)
                result = self.check_file(file_path)
                results.append({
                    "file": file_path,
                    **result
                })
                
                total_files += 1
                if result['success']:
                    success_count += 1
        
        return {
            "total_files": total_files,
            "success_count": success_count,
            "failure_count": total_files - success_count,
            "details": results
        }
