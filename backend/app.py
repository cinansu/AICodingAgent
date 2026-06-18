import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.api.route import router
from backend.config.settings import settings
import uvicorn

app = FastAPI(
    title="AI Code Generator API",
    description="基于 DeepSeek 大模型的代码生成服务 - 支持 Python / JavaScript / Java / C++ 在线编译运行",
    version="1.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

@app.get("/")
async def root():
    return {
        "message": "AI Code Generator API",
        "version": "1.1.0",
        "endpoints": [
            "POST /api/generate - 生成项目",
            "POST /api/analyze - 分析需求",
            "POST /api/plan - 规划项目结构",
            "POST /api/check - 检查项目代码",
            "POST /api/run - 编译并运行代码（python/js/java/cpp）",
            "GET  /api/runner/status - 查询本地语言环境状态",
            "GET  /api/projects - 列出项目",
            "DELETE /api/projects/{name} - 删除项目",
        ],
        "note": "代码执行依赖系统本地编译器：请确保已安装 Python / Node.js / JDK / GCC(或 MinGW)"
    }

if __name__ == "__main__":
    uvicorn.run(
        "app:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=True
    )
