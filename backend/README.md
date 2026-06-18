# AI Code Generator Backend

基于 DeepSeek 大模型的代码生成后端服务。

## 功能特性

- ✅ 需求文档解析
- ✅ 项目结构规划
- ✅ 代码自动生成
- ✅ 项目文件写入
- ✅ 代码校验
- ✅ 项目压缩打包
- ✅ **在线编译运行** - 支持 Python / JavaScript / Java / C++（依赖系统本地编译器）

## 技术栈

- Python 3.8+
- FastAPI
- DeepSeek API

## 快速开始

### 环境要求

- Python 3.8+
- DeepSeek API Key

### 安装依赖

```bash
cd backend
pip install -r requirements.txt
```

### 配置

1. 复制 `.env.example` 为 `.env`
2. 在 `.env` 中填入你的 DeepSeek API Key

```bash
cp .env.example .env
```

编辑 `.env` 文件：
```env
DEEPSEEK_API_KEY=your_deepseek_api_key_here
PORT=8000
HOST=0.0.0.0
```

### 启动服务

```bash
python app.py
```

服务将在 http://localhost:8000 启动

### API 文档

启动服务后访问：
- Swagger UI: http://localhost:8000/docs
- Redoc: http://localhost:8000/redoc

## API 接口

### POST /api/generate
生成完整项目

请求体：
```json
{
  "requirement": "创建一个待办事项应用，使用Python和Flask",
  "tech_stack": ["Python", "Flask"]
}
```

### POST /api/analyze
分析需求文档

请求体：
```json
{
  "requirement": "需求文档内容..."
}
```

### POST /api/plan
规划项目结构

请求体：
```json
{
  "requirement": "创建一个待办事项应用",
  "tech_stack": ["Python", "Flask"]
}
```

### POST /api/check
检查项目代码

参数：`project_name`

### GET /api/projects
列出已生成的项目

### POST /api/run
编译并运行代码。支持语言：`python`、`javascript`、`java`、`cpp`。

请求体：
```json
{
  "language": "python",
  "code": "print('Hello, World!')"
}
```

响应：
```json
{
  "success": true,
  "output": "Hello, World!",
  "execution_time_ms": 123,
  "returncode": 0
}
```

### GET /api/runner/status
查询当前后端检测到的本地语言环境（Python / Node.js / JDK / GCC）。

### DELETE /api/projects/{project_name}
删除指定项目

## 代码执行环境要求

`/api/run` 接口依赖系统本地安装的编译器 / 解释器：

| 语言 | 必须安装 | Windows 建议 | Linux / macOS 建议 |
|------|---------|-------------|---------------------|
| Python | python3 或 python | 官网下载 Python 3.x | `sudo apt install python3` / `brew install python3` |
| JavaScript | node | 官网下载 Node.js LTS | `sudo apt install nodejs` / `brew install node` |
| Java | javac + java | 安装 Oracle JDK 或 OpenJDK 17+ | `sudo apt install openjdk-17-jdk` / `brew install openjdk@17` |
| C++ | g++ 或 clang++ | 安装 MinGW-w64 或使用 MSYS2 | `sudo apt install g++` / `brew install gcc` |

安装后请重新启动后端服务：`python app.py`。

> 最大执行时间：15 秒；超出会被系统终止。

## 项目结构

```
backend/
├── app.py               # 启动入口
├── config/
│   └── settings.py      # 配置文件
├── api/
│   └── route.py         # 接口路由（含代码执行接口）
├── core/
│   ├── req_parser.py    # 需求解析
│   ├── project_planner.py  # 项目结构规划
│   ├── code_generator.py   # 代码生成
│   ├── file_writer.py     # 写文件到本地
│   ├── code_check.py      # 代码校验
│   └── code_runner.py     # 多语言代码执行引擎（新增）
├── llm_client/
│   └── deepseek_client.py  # DeepSeek 大模型对接
├── utils/
│   └── path_helper.py     # 路径工具
├── output/               # 生成的项目输出目录
├── requirements.txt
└── README.md
```

## License

MIT
