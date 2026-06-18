#!/usr/bin/env python3
"""
智能体命令行工具 - AI Agent CLI

用法:
    python cli.py --task design --input requirements.md --output design/
    python cli.py --task code --input spec.md --output project/
    python cli.py --task analyze --input requirements.txt --output analysis/
    python cli.py --task test --input code.py --output tests/
"""

import argparse
import os
import sys
import json
import zipfile
import io

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from llm_client.deepseek_client import DeepSeekClient


def read_input_file(input_path: str) -> str:
    """读取输入文件内容"""
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"输入文件不存在: {input_path}")
    with open(input_path, 'r', encoding='utf-8') as f:
        return f.read()


def ensure_output_dir(output_path: str) -> None:
    """确保输出目录存在"""
    if not os.path.exists(output_path):
        os.makedirs(output_path, exist_ok=True)


def parse_project_structure(response: str):
    """解析AI返回的项目结构"""
    files = []
    
    import re
    file_blocks = re.findall(r'```(\w+)\s+(.+?)\n([\s\S]*?)```', response)
    
    for lang, path, content in file_blocks:
        files.append({
            'path': path.strip(),
            'content': content.strip()
        })
    
    return files


def generate_zip(files):
    """生成 ZIP 文件"""
    zip_buffer = io.BytesIO()
    
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        for file in files:
            zf.writestr(file['path'], file['content'])
    
    zip_buffer.seek(0)
    return zip_buffer.read()


def run_design_task(input_content: str, output_dir: str, client: DeepSeekClient) -> None:
    """执行设计任务"""
    print('🎨 开始设计任务...')
    
    prompt = f"""
基于以下需求文档，进行系统设计：

需求内容：
{input_content}

请输出：
1. 技术方案设计（架构图描述）
2. 核心模块划分
3. API 接口设计
4. 数据库设计（表结构）
5. 关键业务流程

输出格式：使用 Markdown 格式。
"""
    
    response = client.chat(prompt)
    design_content = response
    
    design_file = os.path.join(output_dir, 'design.md')
    with open(design_file, 'w', encoding='utf-8') as f:
        f.write(design_content)
    
    print(f'✅ 设计文档已生成: {design_file}')


def run_code_task(input_content: str, output_dir: str, client: DeepSeekClient) -> None:
    """执行代码生成任务"""
    print('💻 开始代码生成任务...')
    
    prompt = f"""
基于以下需求，生成完整的项目代码：

{input_content}

请按照以下格式输出代码文件：
```python src/main.py
代码内容
```

```javascript src/app.js
代码内容
```

确保输出有效的代码文件结构，包含必要的配置文件。
"""
    
    response = client.chat(prompt)
    files = parse_project_structure(response)
    
    if files:
        ensure_output_dir(output_dir)
        
        for file in files:
            file_path = os.path.join(output_dir, file['path'])
            dir_name = os.path.dirname(file_path)
            
            if dir_name and not os.path.exists(dir_name):
                os.makedirs(dir_name, exist_ok=True)
            
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(file['content'])
            
            print(f'📄 {file["path"]}')
        
        zip_path = os.path.join(output_dir, 'project.zip')
        zip_data = generate_zip(files)
        with open(zip_path, 'wb') as f:
            f.write(zip_data)
        
        print(f'✅ 项目代码已生成到: {output_dir}')
        print(f'📦 ZIP 包已生成: {zip_path}')
    else:
        print('⚠️ 未解析到项目结构，将响应保存为文本')
        with open(os.path.join(output_dir, 'response.txt'), 'w', encoding='utf-8') as f:
            f.write(response)


def run_analyze_task(input_content: str, output_dir: str, client: DeepSeekClient) -> None:
    """执行需求分析任务"""
    print('🔍 开始需求分析任务...')
    
    prompt = f"""
请分析以下需求文档：

{input_content}

请输出：
1. 需求概述
2. 功能需求清单
3. 非功能需求
4. 潜在风险和挑战
5. 建议的技术方案
"""
    
    response = client.chat(prompt)
    
    ensure_output_dir(output_dir)
    analyze_file = os.path.join(output_dir, 'analysis.md')
    with open(analyze_file, 'w', encoding='utf-8') as f:
        f.write(response)
    
    print(f'✅ 需求分析报告已生成: {analyze_file}')


def run_test_task(input_content: str, output_dir: str, client: DeepSeekClient) -> None:
    """执行测试用例生成任务"""
    print('🧪 开始测试用例生成任务...')
    
    prompt = f"""
基于以下需求或代码，生成测试用例：

{input_content}

请输出：
1. 测试用例清单
2. 单元测试代码
3. 集成测试场景
4. 测试数据示例

输出格式：使用 Markdown 格式，并包含可执行的测试代码。
"""
    
    response = client.chat(prompt)
    
    ensure_output_dir(output_dir)
    test_file = os.path.join(output_dir, 'test_cases.md')
    with open(test_file, 'w', encoding='utf-8') as f:
        f.write(response)
    
    print(f'✅ 测试用例已生成: {test_file}')


def main():
    parser = argparse.ArgumentParser(
        prog='agent',
        description='智能体命令行工具 - AI Agent CLI',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""示例:
  python cli.py --task design --input requirements.md --output design/
  python cli.py --task code --input spec.md --output project/
  python cli.py --task analyze --input requirements.txt --output analysis/
  python cli.py --task test --input code.py --output tests/
"""
    )
    
    parser.add_argument(
        '--task', '-t',
        required=True,
        choices=['design', 'code', 'analyze', 'test'],
        help='任务类型: design(架构设计), code(代码生成), analyze(需求分析), test(测试用例)'
    )
    
    parser.add_argument(
        '--input', '-i',
        help='输入文件路径（需求文档）'
    )
    
    parser.add_argument(
        '--output', '-o',
        required=True,
        help='输出目录路径'
    )
    
    parser.add_argument(
        '--api-key', '-k',
        help='DeepSeek API Key（也可通过环境变量 DEEPSEEK_API_KEY 设置）'
    )
    
    parser.add_argument(
        '--model', '-m',
        default='deepseek-chat',
        help='模型名称（默认: deepseek-chat）'
    )
    
    args = parser.parse_args()
    
    try:
        print(f'🚀 启动智能体任务: {args.task}')
        
        api_key = args.api_key or os.environ.get('DEEPSEEK_API_KEY')
        if not api_key:
            print('⚠️ 未提供 API Key，将尝试从配置文件读取')
            try:
                from config.settings import settings
                api_key = settings.DEEPSEEK_API_KEY
            except:
                pass
        
        if not api_key:
            raise ValueError('未设置 DeepSeek API Key，请通过 --api-key 参数或环境变量 DEEPSEEK_API_KEY 设置')
        
        client = DeepSeekClient(api_key, args.model)
        
        if args.input:
            print(f'📥 读取输入文件: {args.input}')
            input_content = read_input_file(args.input)
        else:
            print('📝 使用命令行输入内容作为任务描述')
            input_content = args.task
        
        ensure_output_dir(args.output)
        
        if args.task == 'design':
            run_design_task(input_content, args.output, client)
        elif args.task == 'code':
            run_code_task(input_content, args.output, client)
        elif args.task == 'analyze':
            run_analyze_task(input_content, args.output, client)
        elif args.task == 'test':
            run_test_task(input_content, args.output, client)
        
        print('\n🎉 任务完成！')
        
    except Exception as e:
        print(f'❌ 任务执行失败: {e}')
        sys.exit(1)


if __name__ == '__main__':
    main()