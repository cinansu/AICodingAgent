import os
from pathlib import Path

def ensure_dir(path: str) -> str:
    """确保目录存在，如果不存在则创建"""
    os.makedirs(path, exist_ok=True)
    return path

def get_project_root() -> str:
    """获取项目根目录"""
    return os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def get_output_dir(project_name: str = None) -> str:
    """获取输出目录"""
    from backend.config.settings import settings
    
    base_dir = ensure_dir(settings.OUTPUT_DIR)
    
    if project_name:
        project_dir = os.path.join(base_dir, project_name)
        return ensure_dir(project_dir)
    
    return base_dir

def get_temp_dir() -> str:
    """获取临时目录"""
    from backend.config.settings import settings
    return ensure_dir(settings.TEMP_DIR)

def sanitize_filename(filename: str) -> str:
    """清理文件名，移除非法字符"""
    invalid_chars = '<>:"/\\|?*'
    for char in invalid_chars:
        filename = filename.replace(char, '_')
    return filename.strip()

def is_valid_path(path: str, base_dir: str) -> bool:
    """检查路径是否在指定目录内（防止路径遍历攻击）"""
    abs_path = os.path.abspath(path)
    abs_base = os.path.abspath(base_dir)
    return abs_path.startswith(abs_base + os.sep) or abs_path == abs_base

def get_file_extension(language: str) -> str:
    """根据编程语言获取文件扩展名"""
    extensions = {
        'python': '.py',
        'java': '.java',
        'javascript': '.js',
        'typescript': '.ts',
        'cpp': '.cpp',
        'c': '.c',
        'go': '.go',
        'rust': '.rs',
        'php': '.php',
        'ruby': '.rb',
        'swift': '.swift',
        'kotlin': '.kt',
        'html': '.html',
        'css': '.css',
        'json': '.json',
        'yaml': '.yaml',
        'yml': '.yml',
        'md': '.md',
        'txt': '.txt'
    }
    return extensions.get(language.lower(), '.txt')
