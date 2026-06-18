from typing import List, Dict, Any
from backend.llm_client.deepseek_client import DeepSeekClient

class CodeGenerator:
    def __init__(self, llm_client: DeepSeekClient = None):
        self.llm_client = llm_client or DeepSeekClient()
    
    def generate_file(self, file_path: str, project_context: str, requirement: str) -> str:
        """生成单个文件内容"""
        return self.llm_client.generate_file_content(file_path, project_context, requirement)
    
    def generate_project(self, project_plan: Dict[str, Any]) -> List[Dict[str, str]]:
        """生成整个项目的代码"""
        files = []
        project_context = f"""
项目名称: {project_plan['project_name']}
技术栈: {', '.join(project_plan['tech_stack'])}
功能特性: {', '.join(project_plan['features'][:3])}
        """.strip()
        
        for file_info in project_plan['files']:
            if file_info['is_directory']:
                continue
            
            try:
                content = self.generate_file(
                    file_info['path'],
                    project_context,
                    project_plan['description']
                )
                
                files.append({
                    "path": file_info['path'],
                    "content": content,
                    "name": file_info['name']
                })
            except Exception as e:
                print(f"Failed to generate {file_info['path']}: {e}")
                files.append({
                    "path": file_info['path'],
                    "content": f"# Auto-generated file\n# Error: {str(e)}",
                    "name": file_info['name']
                })
        
        return files
    
    def generate_readme(self, project_plan: Dict[str, Any]) -> str:
        """生成README文件"""
        return f"""# {project_plan['project_name']}

{project_plan['description']}

## 功能特性

{chr(10).join([f"- {feature}" for feature in project_plan['features']])}

## 技术栈

{chr(10).join([f"- {tech}" for tech in project_plan['tech_stack']])}

## 项目结构

```
{self._format_project_tree(project_plan['files'])}
```

## 快速开始

### 安装依赖

```bash
# 根据项目类型执行相应命令
```

### 运行项目

```bash
# 根据项目类型执行相应命令
```

## License

MIT
"""
    
    def _format_project_tree(self, files: List[Dict[str, str]]) -> str:
        """格式化项目树"""
        tree = []
        for file in files:
            tree.append(file['path'])
        return '\n'.join(tree)
