from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from backend.core.req_parser import RequirementParser
from backend.core.project_planner import ProjectPlanner
from backend.core.code_generator import CodeGenerator
from backend.core.file_writer import FileWriter
from backend.core.code_check import CodeChecker
from backend.core.code_runner import CodeRunner
from backend.utils.path_helper import get_output_dir

router = APIRouter()

class GenerateRequest(BaseModel):
    requirement: str
    tech_stack: List[str] = None

class AnalyzeRequest(BaseModel):
    requirement: str

class FileInfo(BaseModel):
    path: str
    content: str
    name: str

class ProjectResponse(BaseModel):
    project_name: str
    description: str
    tech_stack: List[str]
    features: List[str]
    files: List[Dict[str, str]]
    output_path: str
    zip_path: str = None

class CodeRunRequest(BaseModel):
    language: str
    code: str

class CodeRunResponse(BaseModel):
    success: bool
    output: str
    execution_time_ms: int
    returncode: Optional[int] = None

class RunnerStatusResponse(BaseModel):
    python_available: bool
    node_available: bool
    java_available: bool
    cpp_available: bool
    message: str

@router.post("/api/generate", response_model=ProjectResponse)
async def generate_project(request: GenerateRequest):
    """根据需求生成完整项目"""
    try:
        # 规划项目结构
        planner = ProjectPlanner()
        project_plan = planner.plan(request.requirement, request.tech_stack)
        
        # 生成代码
        generator = CodeGenerator()
        files = generator.generate_project(project_plan)
        
        # 添加README
        readme_content = generator.generate_readme(project_plan)
        files.append({
            "path": "README.md",
            "content": readme_content,
            "name": "README.md"
        })
        
        # 写入项目
        writer = FileWriter()
        output_path = writer.write_project(files, project_plan['project_name'])
        
        # 写入依赖文件
        writer.write_requirements(output_path, project_plan['tech_stack'])
        writer.write_package_json(output_path, project_plan['tech_stack'])
        
        # 创建压缩包
        zip_path = writer.create_zip(project_plan['project_name'], files)
        
        return {
            "project_name": project_plan['project_name'],
            "description": project_plan['description'],
            "tech_stack": project_plan['tech_stack'],
            "features": project_plan['features'],
            "files": files,
            "output_path": output_path,
            "zip_path": zip_path
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/api/analyze")
async def analyze_requirement(request: AnalyzeRequest):
    """分析需求文档"""
    try:
        parser = RequirementParser()
        result = parser.parse(request.requirement)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/api/plan")
async def plan_project(request: GenerateRequest):
    """规划项目结构"""
    try:
        planner = ProjectPlanner()
        result = planner.plan(request.requirement, request.tech_stack)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/api/check")
async def check_project(project_name: str):
    """检查项目代码"""
    try:
        project_dir = get_output_dir(project_name)
        
        if not project_dir or not __import__('os').path.exists(project_dir):
            raise HTTPException(status_code=404, detail="Project not found")
        
        checker = CodeChecker()
        result = checker.check_project(project_dir)
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/api/projects")
async def list_projects():
    """列出已生成的项目"""
    try:
        output_dir = get_output_dir()
        projects = []
        
        if __import__('os').path.exists(output_dir):
            for item in __import__('os').listdir(output_dir):
                item_path = __import__('os').path.join(output_dir, item)
                if __import__('os').path.isdir(item_path):
                    projects.append({
                        "name": item,
                        "path": item_path,
                        "files_count": len([f for f in __import__('os').walk(item_path)][0][2])
                    })
        
        return {"projects": projects}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/api/projects/{project_name}")
async def delete_project(project_name: str):
    """删除指定项目"""
    try:
        import shutil
        project_dir = get_output_dir(project_name)
        
        if not __import__('os').path.exists(project_dir):
            raise HTTPException(status_code=404, detail="Project not found")
        
        shutil.rmtree(project_dir)
        return {"message": f"Project {project_name} deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------- 代码执行接口 ----------------


@router.post("/api/run", response_model=CodeRunResponse)
async def run_code_endpoint(request: CodeRunRequest):
    """编译并运行代码。支持 python / javascript / java / cpp。"""
    try:
        if not request.code or not request.code.strip():
            raise HTTPException(status_code=400, detail="代码内容不能为空")

        runner = CodeRunner()
        result = runner.run(request.language, request.code)
        return CodeRunResponse(
            success=result["success"],
            output=result["output"],
            execution_time_ms=result["execution_time_ms"],
            returncode=result.get("returncode"),
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"运行失败: {e}")


@router.get("/api/runner/status", response_model=RunnerStatusResponse)
async def runner_status():
    """查询后端支持的语言环境状态（检测编译器/解释器是否安装）。"""
    import shutil

    python_available = shutil.which("python3") is not None or shutil.which("python") is not None
    node_available = shutil.which("node") is not None
    java_available = shutil.which("javac") is not None and shutil.which("java") is not None
    cpp_available = shutil.which("g++") is not None or shutil.which("clang++") is not None

    available = []
    missing = []
    if python_available:
        available.append("Python")
    else:
        missing.append("Python")
    if node_available:
        available.append("JavaScript/Node.js")
    else:
        missing.append("Node.js")
    if java_available:
        available.append("Java")
    else:
        missing.append("Java(JDK)")
    if cpp_available:
        available.append("C++(g++/clang++)")
    else:
        missing.append("C++(g++/clang++)")

    message = f"可用环境: {', '.join(available) or '无'}"
    if missing:
        message += f"；未安装: {', '.join(missing)}（请安装后重启后端服务）"

    return RunnerStatusResponse(
        python_available=python_available,
        node_available=node_available,
        java_available=java_available,
        cpp_available=cpp_available,
        message=message,
    )
