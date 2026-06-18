# AI Code Agent - VS Code Extension

An AI-powered code generation, analysis, and project scaffolding extension for Visual Studio Code.

## Features

- 🤖 **AI Chat** - Chat with AI to discuss code, get explanations, or solve problems
- 📁 **Project Generation** - Generate complete projects from requirements
- 🔍 **Code Analysis** - Analyze and review your code with AI insights
- ▶️ **Code Execution** - Run Python, JavaScript, Java, and C++ code directly in VS Code
- 💻 **Code Insertion** - Insert AI-generated code directly into your editor

## Installation

1. Clone this repository or download the extension
2. Open the `vscode-extension` folder in VS Code
3. Run `npm install` to install dependencies
4. Press `F5` to open a new VS Code window with the extension

## Configuration

Before using the extension, you need to configure your DeepSeek API key:

1. Open VS Code Settings (Ctrl+,)
2. Search for "AI Code Agent"
3. Enter your DeepSeek API key in the `aiCodeAgent.apiKey` field

Alternatively, you can set it via `settings.json`:

```json
{
  "aiCodeAgent.apiKey": "your-deepseek-api-key",
  "aiCodeAgent.model": "deepseek-chat",
  "aiCodeAgent.codeRunnerUrl": "http://localhost:8000"
}
```

## Backend Setup

For code execution, you need to start the backend server:

```bash
cd backend
pip install -r requirements.txt
python app.py
```

The backend will run on `http://localhost:8000`.

## Usage

### Commands

| Command | Shortcut | Description |
|---------|----------|-------------|
| `AI Code Agent: Open Chat` | Ctrl+Shift+A | Open the AI chat panel |
| `AI Code Agent: Generate Project` | - | Generate a project from requirements |
| `AI Code Agent: Analyze Code` | Ctrl+Shift+B | Analyze the current file |
| `AI Code Agent: Run Code` | - | Run the current file |
| `AI Code Agent: Chat with Selection` | - | Chat about selected code |

### Sidebar View

The extension adds a sidebar view with:
- Project generation input
- Quick action buttons (Analyze, Run)
- Generated files list

### Chat Features

- Type questions about code
- Get code explanations
- Generate new code
- Run code directly from chat
- Insert code into editor

### Project Generation

1. Use the sidebar or command palette
2. Enter your project requirements
3. AI generates complete project structure
4. Files are saved to your workspace

## Supported Languages

| Language | Execution | Analysis |
|----------|-----------|----------|
| Python | ✅ | ✅ |
| JavaScript | ✅ | ✅ |
| Java | ✅ | ✅ |
| C++ | ✅ | ✅ |
| TypeScript | ❌ | ✅ |
| Go | ❌ | ✅ |
| Rust | ❌ | ✅ |

## Development

```bash
# Install dependencies
npm install

# Compile TypeScript
npm run compile

# Watch for changes
npm run watch

# Run tests
npm test
```

## Project Structure

```
vscode-extension/
├── package.json          # Extension manifest
├── tsconfig.json         # TypeScript config
├── src/
│   ├── extension.ts      # Main entry point
│   ├── panels/
│   │   └── AIChatPanel.ts # Chat webview panel
│   ├── views/
│   │   └── SidebarProvider.ts # Sidebar view
│   └── services/
│       ├── DeepSeekService.ts   # AI API client
│       ├── CodeRunnerService.ts  # Code execution
│       └── ProjectGenerator.ts   # Project scaffolding
└── media/
    └── icon.svg          # Extension icon
```

## License

MIT
