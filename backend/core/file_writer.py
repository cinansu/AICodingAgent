import os
import zipfile
from typing import List, Dict
from backend.utils.path_helper import ensure_dir, sanitize_filename, get_output_dir

class FileWriter:
    def __init__(self):
        pass
    
    def write_file(self, file_path: str, content: str, base_dir: str = None) -> str:
        """写入单个文件"""
        if base_dir:
            full_path = os.path.join(base_dir, file_path)
        else:
            full_path = file_path
        
        # 确保目录存在
        dir_path = os.path.dirname(full_path)
        ensure_dir(dir_path)
        
        # 清理文件名
        full_path = sanitize_filename(full_path)
        
        with open(full_path, 'w', encoding='utf-8') as f:
            f.write(content)
        
        return full_path
    
    def write_project(self, files: List[Dict[str, str]], project_name: str) -> str:
        """写入整个项目"""
        project_dir = get_output_dir(project_name)
        
        for file_info in files:
            self.write_file(file_info['path'], file_info['content'], project_dir)
        
        return project_dir
    
    def create_zip(self, project_name: str, files: List[Dict[str, str]]) -> str:
        """创建项目压缩包"""
        output_dir = get_output_dir()
        zip_path = os.path.join(output_dir, f"{project_name}.zip")
        
        with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
            for file_info in files:
                zipf.writestr(os.path.join(project_name, file_info['path']), file_info['content'])
        
        return zip_path
    
    def write_requirements(self, project_dir: str, tech_stack: List[str]) -> None:
        """写入依赖文件"""
        requirements = []
        
        if 'Python' in tech_stack:
            requirements.append("# Python dependencies")
            if 'Django' in tech_stack:
                requirements.append("django>=4.2")
            if 'Flask' in tech_stack:
                requirements.append("flask>=2.3")
            if 'FastAPI' in tech_stack:
                requirements.append("fastapi>=0.100")
                requirements.append("uvicorn>=0.23")
        
        if requirements:
            requirements_path = os.path.join(project_dir, 'requirements.txt')
            with open(requirements_path, 'w', encoding='utf-8') as f:
                f.write('\n'.join(requirements))
    
    def write_package_json(self, project_dir: str, tech_stack: List[str]) -> None:
        """写入package.json"""
        if 'Node.js' in tech_stack or 'React' in tech_stack or 'Vue' in tech_stack:
            package_json = {
                "name": os.path.basename(project_dir),
                "version": "1.0.0",
                "description": "Auto-generated project",
                "scripts": {
                    "start": "node index.js",
                    "dev": "nodemon index.js"
                },
                "dependencies": {}
            }
            
            if 'React' in tech_stack:
                package_json["dependencies"]["react"] = "^18.2.0"
                package_json["dependencies"]["react-dom"] = "^18.2.0"
            
            if 'Vue' in tech_stack:
                package_json["dependencies"]["vue"] = "^3.3.0"
            
            import json
            package_path = os.path.join(project_dir, 'package.json')
            with open(package_path, 'w', encoding='utf-8') as f:
                json.dump(package_json, f, indent=2)
