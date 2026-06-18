import * as vscode from 'vscode';
import * as path from 'path';
import { DeepSeekService } from '../services/DeepSeekService';
import { CodeRunnerService } from '../services/CodeRunnerService';
import { ProjectGenerator, ProjectStructure } from '../services/ProjectGenerator';

export class SidebarProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'aiCodeAgentView';
  
  private _view?: vscode.WebviewView;
  private _extensionUri: vscode.Uri;
  private deepSeek: DeepSeekService;
  private codeRunner: CodeRunnerService;
  private projectGenerator: ProjectGenerator;
  private currentProject: ProjectStructure | null = null;

  constructor(
    extensionUri: vscode.Uri,
    deepSeek: DeepSeekService,
    codeRunner: CodeRunnerService,
    projectGenerator: ProjectGenerator
  ) {
    this._extensionUri = extensionUri;
    this.deepSeek = deepSeek;
    this.codeRunner = codeRunner;
    this.projectGenerator = projectGenerator;
  }

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri]
    };

    webviewView.webview.html = this._getHtmlForWebview();

    webviewView.webview.onDidReceiveMessage(async (message) => {
      try {
        switch (message.command) {
          case 'openChat':
            vscode.commands.executeCommand('aiCodeAgent.openChat');
            break;
          case 'generateProject':
            await this.handleGenerateProject(message.requirement);
            break;
          case 'analyzeFile':
            await this.handleAnalyzeFile();
            break;
          case 'runFile':
            await this.handleRunFile();
            break;
          case 'saveProject':
            await this.handleSaveProject();
            break;
          case 'openFile':
            this.handleOpenFile(message.path);
            break;
        }
      } catch (error: any) {
        vscode.window.showErrorMessage(`Error processing command '${message.command}': ${error.message}`);
      }
    });

    webviewView.onDidChangeVisibility(() => {
      if (webviewView.visible && this._view) {
        this._view.webview.postMessage({ command: 'refresh' });
      }
    });
  }

  public updateProject(project: ProjectStructure) {
    this.currentProject = project;
    if (this._view) {
      this._view.webview.postMessage({
        command: 'updateProject',
        project: {
          name: project.name,
          description: project.description,
          files: project.files.map(f => ({ path: f.path }))
        }
      });
    }
  }

  public getCurrentProject(): ProjectStructure | null {
    return this.currentProject;
  }

  private async handleGenerateProject(requirement: string) {
    if (!this._view) return;

    try {
      this._view.webview.postMessage({ command: 'setStatus', status: 'generating' });

      const project = await this.projectGenerator.generateProject(requirement);
      this.currentProject = project;

      this._view.webview.postMessage({
        command: 'setStatus',
        status: 'success',
        project: {
          name: project.name,
          description: project.description,
          files: project.files.map(f => ({ path: f.path }))
        }
      });

      vscode.window.showInformationMessage(
        `Project generated with ${project.files.length} files!`
      );
    } catch (error: any) {
      this._view.webview.postMessage({
        command: 'setStatus',
        status: 'error',
        error: error.message
      });
      vscode.window.showErrorMessage(`Failed to generate project: ${error.message}`);
    }
  }

  private async handleAnalyzeFile() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('No active file to analyze');
      return;
    }

    const code = editor.document.getText();
    const language = editor.document.languageId;

    try {
      const analysis = await this.deepSeek.analyzeCode(code, language);
      
      const channel = vscode.window.createOutputChannel('Code Analysis');
      channel.clear();
      channel.appendLine(analysis);
      channel.show();
    } catch (error: any) {
      vscode.window.showErrorMessage(`Analysis failed: ${error.message}`);
    }
  }

  private async handleRunFile() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('No active file to run');
      return;
    }

    const code = editor.document.getText();
    let language: string;

    switch (editor.document.languageId) {
      case 'python':
        language = 'python';
        break;
      case 'javascript':
        language = 'javascript';
        break;
      case 'java':
        language = 'java';
        break;
      case 'cpp':
      case 'c':
        language = 'cpp';
        break;
      default:
        vscode.window.showWarningMessage(`Cannot run ${editor.document.languageId} files`);
        return;
    }

    try {
      const result = await this.codeRunner.runCode(code, language);
      
      const channel = vscode.window.createOutputChannel(`Run: ${language}`);
      channel.clear();
      channel.appendLine(result.output);
      channel.appendLine(`\n[Exit code: ${result.returncode || 0}]`);
      channel.show();
    } catch (error: any) {
      vscode.window.showErrorMessage(`Execution failed: ${error.message}`);
    }
  }

  private async handleSaveProject() {
    if (!this.currentProject) {
      vscode.window.showWarningMessage('No project to save');
      return;
    }

    await this.projectGenerator.saveProjectToWorkspace(this.currentProject);
  }

  private handleOpenFile(filePath: string) {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return;

    // Find the file in the current project
    const file = this.currentProject?.files.find(f => f.path === filePath);
    if (file) {
      // Create a new untitled document with the file content
      const ext = path.extname(filePath).slice(1) || 'plaintext';
      const languageMap: Record<string, string> = {
        'py': 'python',
        'js': 'javascript',
        'ts': 'typescript',
        'java': 'java',
        'cpp': 'cpp',
        'c': 'c',
        'go': 'go',
        'rs': 'rust'
      };
      
      vscode.workspace.openTextDocument({
        content: file.content,
        language: languageMap[ext] || ext
      }).then(doc => {
        vscode.window.showTextDocument(doc);
      });
    }
  }
  

  private _getHtmlForWebview(): string {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AI Code Agent</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
      margin: 0;
      padding: 0;
      background: #1e1e1e;
      color: #d4d4d4;
      line-height: 1.6;
    }
    .container { padding: 16px; }
    
    .welcome-section {
      text-align: center;
      padding: 20px 0;
      margin-bottom: 20px;
    }
    .welcome-icon {
      font-size: 48px;
      margin-bottom: 12px;
    }
    .welcome-title {
      font-size: 18px;
      font-weight: 600;
      color: #ffffff;
      margin-bottom: 4px;
    }
    .welcome-subtitle {
      font-size: 12px;
      color: #888;
    }

    .section { margin-bottom: 20px; }
    .section-title {
      font-size: 11px;
      font-weight: 600;
      color: #888;
      margin-bottom: 10px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .input-group { margin-bottom: 10px; }
    .input {
      width: 100%;
      padding: 10px 12px;
      background: #2d2d2d;
      border: 1px solid #3c3c3c;
      border-radius: 6px;
      color: #ffffff;
      font-size: 13px;
      font-family: inherit;
      resize: vertical;
      min-height: 80px;
      transition: border-color 0.2s;
    }
    .input::placeholder { color: #666; }
    .input:focus {
      outline: none;
      border-color: #007acc;
    }

    .btn {
      width: 100%;
      padding: 10px 14px;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
      font-family: inherit;
      transition: background-color 0.2s;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .btn-primary {
      background: #007acc;
      color: white;
    }
    .btn-primary:hover { background: #005a9e; }
    .btn-primary:active { background: #004a80; }
    .btn-secondary {
      background: #2d2d2d;
      color: #d4d4d4;
      border: 1px solid #3c3c3c;
    }
    .btn-secondary:hover { background: #3c3c3c; }
    .btn-group {
      display: flex;
      gap: 8px;
    }
    .btn-group .btn { flex: 1; }

    .status {
      padding: 10px 12px;
      border-radius: 6px;
      font-size: 12px;
      margin-top: 10px;
      display: none;
      animation: fadeIn 0.3s ease;
    }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(-5px); } to { opacity: 1; transform: translateY(0); } }
    .status.loading {
      background: rgba(0,122,204,0.15);
      color: #007acc;
      display: block;
    }
    .status.error {
      background: rgba(201,92,92,0.15);
      color: #c75c5c;
      display: block;
    }
    .status.success {
      background: rgba(78,201,176,0.15);
      color: #4ec9b0;
      display: block;
    }

    .project-list {
      background: #2d2d2d;
      border-radius: 6px;
      overflow: hidden;
      max-height: 200px;
      overflow-y: auto;
      border: 1px solid #3c3c3c;
    }
    .project-list:empty {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 60px;
    }
    .project-item {
      padding: 9px 12px;
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      border-bottom: 1px solid #3c3c3c;
      transition: background-color 0.15s;
    }
    .project-item:last-child { border-bottom: none; }
    .project-item:hover { background: #3c3c3c; }
    .project-icon { font-size: 14px; }
    .project-name {
      flex: 1;
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: #ccc;
    }

    .feature-cards {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }
    .feature-card {
      background: #2d2d2d;
      border-radius: 8px;
      padding: 12px;
      text-align: center;
      cursor: pointer;
      border: 1px solid #3c3c3c;
      transition: all 0.2s;
    }
    .feature-card:hover {
      background: #3c3c3c;
      border-color: #007acc;
      transform: translateY(-2px);
    }
    .feature-icon {
      font-size: 24px;
      margin-bottom: 6px;
    }
    .feature-title {
      font-size: 11px;
      font-weight: 500;
      color: #ddd;
    }

    .spinner {
      display: inline-block;
      width: 14px;
      height: 14px;
      border: 2px solid #007acc;
      border-top-color: transparent;
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin-right: 6px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .footer {
      margin-top: 20px;
      padding-top: 16px;
      border-top: 1px solid #3c3c3c;
      text-align: center;
    }
    .footer-text {
      font-size: 11px;
      color: #666;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="welcome-section">
      <div class="welcome-icon">🤖</div>
      <div class="welcome-title">AI Code Agent</div>
      <div class="welcome-subtitle">Your intelligent coding assistant</div>
    </div>

    <div class="section">
      <div class="section-title">🚀 Generate Project</div>
      <div class="input-group">
        <textarea class="input" id="requirementInput" placeholder="Describe your project...&#10;e.g., Create a Python REST API with Flask and SQLite"></textarea>
      </div>
      <button class="btn btn-primary" id="generateBtn">
        Generate Project
      </button>
      <div class="status" id="status"></div>
    </div>

    <div class="section">
      <div class="section-title">✨ Quick Actions</div>
      <div class="feature-cards">
        <div class="feature-card" id="analyzeCard">
          <div class="feature-icon">🔍</div>
          <div class="feature-title">Analyze Code</div>
        </div>
        <div class="feature-card" id="runCard">
          <div class="feature-icon">▶️</div>
          <div class="feature-title">Run Code</div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">📁 Generated Files</div>
      <div class="project-list" id="fileList">
        <div class="project-item" style="color: #666;">
          <span class="project-icon">📄</span>
          <span class="project-name">No files generated yet</span>
        </div>
      </div>
    </div>

    <div class="footer">
      <div class="footer-text">Press Ctrl+Shift+A to open chat</div>
    </div>
  </div>

  <script>
    const vscode = acquireVsCodeApi();
    const statusEl = document.getElementById('status');
    const fileListEl = document.getElementById('fileList');

    function showStatus(type, message) {
      if (!statusEl) return;
      statusEl.className = 'status ' + type;
      if (type === 'loading') {
        statusEl.innerHTML = '<span class="spinner"></span>' + message;
      } else {
        statusEl.textContent = message;
      }
    }

    function hideStatus() {
      if (statusEl) {
        statusEl.style.display = 'none';
      }
    }

    document.getElementById('generateBtn').addEventListener('click', () => {
      const requirement = document.getElementById('requirementInput').value.trim();
      if (!requirement) {
        showStatus('error', '❌ Please enter a project description');
        setTimeout(hideStatus, 3000);
        return;
      }
      vscode.postMessage({ command: 'generateProject', requirement });
    });

    document.getElementById('analyzeCard').addEventListener('click', () => {
      vscode.postMessage({ command: 'analyzeFile' });
    });

    document.getElementById('runCard').addEventListener('click', () => {
      vscode.postMessage({ command: 'runFile' });
    });

    window.addEventListener('message', (event) => {
      const data = event.data;
      
      if (data.command === 'refresh') {
        if (fileListEl.children.length === 1 && 
            fileListEl.children[0].textContent.includes('No files')) {
          return;
        }
      }

      if (data.command === 'setStatus') {
        if (data.status === 'generating') {
          showStatus('loading', 'Generating project...');
        } else if (data.status === 'success') {
          showStatus('success', '✅ Project generated successfully!');
          updateFileList(data.project);
          setTimeout(hideStatus, 3000);
        } else if (data.status === 'error') {
          showStatus('error', '❌ ' + data.error);
        }
      }

      if (data.command === 'updateProject') {
        updateFileList(data.project);
      }
    });

    function updateFileList(project) {
      if (!project || !project.files || project.files.length === 0) {
        fileListEl.innerHTML = '<div class="project-item" style="color: #666;"><span class="project-icon">📄</span><span class="project-name">No files generated yet</span></div>';
        return;
      }

      fileListEl.innerHTML = project.files.map(file => {
        const icon = getFileIcon(file.path);
        return \`<div class="project-item" onclick="openFile('\${file.path}')">
          <span class="project-icon">\${icon}</span>
          <span class="project-name">\${file.path}</span>
        </div>\`;
      }).join('');
    }

    function getFileIcon(path) {
      const ext = path.split('.').pop()?.toLowerCase() || '';
      const icons = {
        'py': '🐍', 'js': '📦', 'ts': '📘', 'java': '☕',
        'cpp': '⚙️', 'c': '🔧', 'go': '🐹', 'rs': '🦀',
        'html': '🌐', 'css': '🎨', 'json': '📋', 'md': '📖',
        'xml': '📄', 'yml': '📋', 'yaml': '📋', 'txt': '📝',
        'sql': '🗄️', 'sh': '📜', 'bat': '📜', 'cmd': '📜',
        'gitignore': '📁', 'dockerfile': '🐳', 'docker-compose': '🐳'
      };
      if (path.includes('/') || path.includes('\\')) {
        return '📁';
      }
      return icons[ext] || '📄';
    }

    function openFile(path) {
      vscode.postMessage({ command: 'openFile', path });
    }
  </script>
</body>
</html>`;
  }

  dispose() {}
}
