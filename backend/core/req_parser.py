from typing import Dict, Any, List
from backend.llm_client.deepseek_client import DeepSeekClient

class RequirementParser:
    def __init__(self, llm_client: DeepSeekClient = None):
        self.llm_client = llm_client or DeepSeekClient()
    
    def parse(self, requirement_text: str) -> Dict[str, Any]:
        """解析需求文档"""
        analysis = self.llm_client.analyze_requirement(requirement_text)
        
        return {
            "raw_requirement": requirement_text,
            "analysis": analysis,
            "features": self._extract_features(analysis),
            "tech_stack": self._extract_tech_stack(analysis),
            "data_models": self._extract_data_models(analysis),
            "constraints": self._extract_constraints(analysis)
        }
    
    def _extract_features(self, analysis: str) -> List[str]:
        """提取功能需求"""
        features = []
        lines = analysis.split('\n')
        in_features = False
        
        for line in lines:
            if "功能需求" in line or "Features" in line:
                in_features = True
                continue
            if in_features and line.strip() and not any(keyword in line for keyword in ["非功能", "技术", "数据", "约束"]):
                features.append(line.strip().replace('-', '').strip())
        
        return features[:10]
    
    def _extract_tech_stack(self, analysis: str) -> List[str]:
        """提取技术栈"""
        tech_stack = []
        common_techs = [
            'Python', 'Java', 'JavaScript', 'TypeScript', 'React', 'Vue',
            'Node.js', 'Django', 'Flask', 'FastAPI', 'MySQL', 'PostgreSQL',
            'MongoDB', 'Redis', 'Docker', 'Kubernetes', 'AWS', 'Azure'
        ]
        
        for tech in common_techs:
            if tech.lower() in analysis.lower():
                tech_stack.append(tech)
        
        return tech_stack
    
    def _extract_data_models(self, analysis: str) -> List[str]:
        """提取数据模型"""
        models = []
        lines = analysis.split('\n')
        
        for line in lines:
            if "实体" in line or "模型" in line or "表" in line:
                parts = line.split(':')
                if len(parts) > 1:
                    models.append(parts[0].strip())
        
        return models
    
    def _extract_constraints(self, analysis: str) -> List[str]:
        """提取约束条件"""
        constraints = []
        lines = analysis.split('\n')
        in_constraints = False
        
        for line in lines:
            if "约束" in line or "Constraints" in line:
                in_constraints = True
                continue
            if in_constraints and line.strip():
                constraints.append(line.strip())
        
        return constraints[:5]
