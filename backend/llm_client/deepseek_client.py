import requests
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from typing import List, Dict, Any, Optional
from config.settings import settings

class DeepSeekClient:
    def __init__(self, api_key: str = None):
        self.api_key = api_key or settings.API_KEY
        self.base_url = settings.API_BASE_URL
        self.model_name = settings.MODEL_NAME
        self.max_tokens = settings.MAX_TOKENS
        self.temperature = settings.TEMPERATURE
        
        if not self.api_key:
            raise ValueError("DeepSeek API key is required")
    
    def call_api(self, messages: List[Dict[str, str]], **kwargs) -> str:
        """调用DeepSeek API"""
        url = f"{self.base_url}/chat/completions"
        
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}"
        }
        
        payload = {
            "model": self.model_name,
            "messages": messages,
            "temperature": kwargs.get("temperature", self.temperature),
            "max_tokens": kwargs.get("max_tokens", self.max_tokens),
            "stream": False
        }
        
        try:
            response = requests.post(url, headers=headers, json=payload)
            response.raise_for_status()
            
            data = response.json()
            return data["choices"][0]["message"]["content"]
        except requests.exceptions.RequestException as e:
            raise Exception(f"API request failed: {str(e)}")
        except KeyError:
            raise Exception("Invalid API response format")
    
    def generate_code(self, prompt: str, language: str = "python") -> str:
        """生成代码"""
        messages = [
            {
                "role": "system",
                "content": f"You are a senior {language} developer. Generate clean, efficient, and well-documented code."
            },
            {
                "role": "user",
                "content": prompt
            }
        ]
        return self.call_api(messages)
    
    def analyze_requirement(self, requirement: str) -> str:
        """分析需求文档"""
        messages = [
            {
                "role": "system",
                "content": "你是一个专业的需求分析师。请分析用户的需求文档，提取关键信息，包括：功能需求、非功能需求、技术约束、数据模型等。"
            },
            {
                "role": "user",
                "content": requirement
            }
        ]
        return self.call_api(messages)
    
    def generate_project_structure(self, requirement: str) -> str:
        """生成项目结构"""
        messages = [
            {
                "role": "system",
                "content": """你是一个资深架构师。请根据用户需求生成完整的项目文件结构。
输出格式要求：
- 每行一个文件路径
- 使用缩进表示目录层级
- 只输出文件路径，不包含其他内容

例如：
project/
├── src/
│   ├── main.py
│   └── utils/
│       └── helper.py
├── tests/
│   └── test_main.py
├── requirements.txt
└── README.md
"""
            },
            {
                "role": "user",
                "content": requirement
            }
        ]
        return self.call_api(messages, temperature=0.3)
    
    def generate_file_content(self, file_path: str, project_context: str, requirement: str) -> str:
        """生成单个文件内容"""
        messages = [
            {
                "role": "system",
                "content": f"""你是一个专业的软件开发工程师。请根据项目上下文和需求，为文件 {file_path} 生成完整的代码。
项目上下文：{project_context}

要求：
1. 代码必须完整且可运行
2. 包含适当的注释和文档
3. 遵循最佳实践
4. 只输出代码内容，不包含解释性文字
"""
            },
            {
                "role": "user",
                "content": requirement
            }
        ]
        return self.call_api(messages)
    
    def chat(self, prompt: str, system_prompt: str = None) -> str:
        """通用聊天接口"""
        messages = []
        
        if system_prompt:
            messages.append({
                "role": "system",
                "content": system_prompt
            })
        
        messages.append({
            "role": "user",
            "content": prompt
        })
        
        return self.call_api(messages)
