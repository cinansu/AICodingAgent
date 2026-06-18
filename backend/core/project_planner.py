from typing import List, Dict, Any
from backend.llm_client.deepseek_client import DeepSeekClient
from backend.core.req_parser import RequirementParser

class ProjectPlanner:
    def __init__(self, llm_client: DeepSeekClient = None):
        self.llm_client = llm_client or DeepSeekClient()
    
    def plan(self, requirement: str, tech_stack: List[str] = None) -> Dict[str, Any]:
        """规划项目结构"""
        parsed_requirement = RequirementParser(self.llm_client).parse(requirement)
        structure_text = self.llm_client.generate_project_structure(requirement)
        
        files = self._parse_structure(structure_text)
        
        return {
            "project_name": self._generate_project_name(requirement),
            "description": requirement[:100] + "...",
            "tech_stack": tech_stack or parsed_requirement["tech_stack"],
            "features": parsed_requirement["features"],
            "files": files,
            "total_files": len(files)
        }
    
    def _parse_structure(self, structure_text: str) -> List[Dict[str, str]]:
        """解析项目结构文本"""
        files = []
        lines = structure_text.split('\n')
        
        current_path = ""
        indent_level = -1
        
        for line in lines:
            stripped = line.lstrip('├└│─ ')
            if not stripped or stripped.strip() == "":
                continue
            
            # 计算缩进级别
            leading_chars = line[:len(line) - len(stripped)]
            level = leading_chars.count('├') + leading_chars.count('└')
            
            # 提取目录/文件名
            name = stripped.replace('/', '').strip()
            
            if level > indent_level:
                # 进入下一级
                current_path = f"{current_path}/{name}" if current_path else name
            elif level == indent_level:
                # 同级替换
                parts = current_path.rsplit('/', 1)
                current_path = f"{parts[0]}/{name}" if len(parts) > 1 else name
            else:
                # 返回上级
                steps_up = indent_level - level + 1
                parts = current_path.rsplit('/', steps_up)
                current_path = f"{parts[0]}/{name}" if len(parts) > 1 else name
            
            indent_level = level
            
            # 判断是文件还是目录
            is_directory = name.endswith('/') or '.' not in name
            files.append({
                "path": current_path.rstrip('/'),
                "is_directory": is_directory,
                "name": name.rstrip('/')
            })
        
        return files
    
    def _generate_project_name(self, requirement: str) -> str:
        """从需求中生成项目名称"""
        keywords = ["系统", "平台", "应用", "工具", "服务", "管理"]
        
        for keyword in keywords:
            if keyword in requirement:
                idx = requirement.index(keyword)
                # 提取关键词前后的文字
                start = max(0, idx - 10)
                name = requirement[start:idx + len(keyword)].strip()
                # 清理特殊字符
                name = ''.join(c for c in name if c.isalnum() or c in [' ', '_', '-'])
                return name.replace(' ', '_').lower()
        
        return "project"
