import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import axios from 'axios';
import { CodeRunnerService } from './CodeRunnerService';

export interface ProjectFile {
  path: string;
  content: string;
}

export interface ProjectStructure {
  name: string;
  description: string;
  files: ProjectFile[];
}

export class ProjectGenerator {
  private codeRunner: CodeRunnerService;

  constructor(codeRunner: CodeRunnerService) {
    this.codeRunner = codeRunner;
  }

  public async generateProject(requirement: string): Promise<ProjectStructure> {
    // Get DeepSeek API key from settings
    const config = vscode.workspace.getConfiguration('aiCodeAgent');
    const apiKey = config.get<string>('apiKey', '');

    if (!apiKey) {
      throw new Error('API key not configured');
    }

    // Call DeepSeek API to generate project structure
    const response = await this.callDeepSeekAPI(apiKey, requirement);
    
    // Parse project structure from response
    const files = this.parseProjectFiles(response);
    
    const project: ProjectStructure = {
      name: this.extractProjectName(requirement),
      description: requirement,
      files
    };

    return project;
  }

  private async callDeepSeekAPI(apiKey: string, requirement: string): Promise<string> {
    const response = await vscode.window.withProgress({
      location: vscode.ProgressLocation.Notification,
      title: 'Generating project with AI...',
      cancellable: false
    }, async () => {
      const res = await axios.post('https://api.deepseek.com/v1/chat/completions', {
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: `You are a professional software architect. Generate complete project structures based on requirements.

Output format: For each file, use markdown code blocks with the language and file path:
\`\`\`[extension] [filepath]
[file content]
\`\`\`

Example:
\`\`\`python src/main.py
print("Hello")
\`\`\`

Make sure all files are complete, functional, and follow best practices.`
          },
          {
            role: 'user',
            content: `Generate a complete project based on this requirement:\n\n${requirement}`
          }
        ],
        max_tokens: 4000,
        temperature: 0.7
      }, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      const data = res.data as any;
      return data.choices[0].message.content;
    });

    return response;
  }

  private parseProjectFiles(response: string): ProjectFile[] {
    const files: ProjectFile[] = [];
    
    // Match code blocks with language and filepath
    const codeBlockRegex = /```(\w+)\s+([^\s]+)\n([\s\S]*?)```/g;
    let match;

    while ((match = codeBlockRegex.exec(response)) !== null) {
      const [, language, filepath, content] = match;
      files.push({
        path: filepath.trim(),
        content: content.trim()
      });
    }

    // If no files found, try simpler pattern
    if (files.length === 0) {
      const simpleRegex = /```[\w]*\s*\n?([\s\S]*?)```/g;
      const content = simpleRegex.exec(response);
      if (content) {
        files.push({
          path: 'generated_code.txt',
          content: content[1].trim()
        });
      }
    }

    return files;
  }

  private extractProjectName(requirement: string): string {
    // Try to extract a project name from the requirement
    const words = requirement.toLowerCase().split(/\s+/);
    const importantWords = words.filter(w => 
      w.length > 3 && 
      !['the', 'and', 'for', 'with', 'from', 'that', 'this'].includes(w)
    );
    
    if (importantWords.length >= 2) {
      return importantWords.slice(0, 2).join('_');
    }
    
    return 'generated_project';
  }

  public async saveProjectToWorkspace(project: ProjectStructure): Promise<void> {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    
    if (!workspaceFolder) {
      // Create project in temp location
      const tempDir = path.join(os.tmpdir(), project.name);
      await this.saveToDirectory(project, tempDir);
      vscode.window.showInformationMessage(`Project saved to: ${tempDir}`);
      return;
    }

    const projectDir = path.join(workspaceFolder.uri.fsPath, project.name);
    await this.saveToDirectory(project, projectDir);
    
    // Refresh workspace to show new files
    vscode.commands.executeCommand('workbench.files.action.refreshFilesExplorer');
    
    vscode.window.showInformationMessage(`Project saved to: ${projectDir}`);
  }

  private async saveToDirectory(project: ProjectStructure, dir: string): Promise<void> {
    // Create directory if it doesn't exist
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Save each file
    for (const file of project.files) {
      const filePath = path.join(dir, file.path);
      const fileDir = path.dirname(filePath);

      if (!fs.existsSync(fileDir)) {
        fs.mkdirSync(fileDir, { recursive: true });
      }

      fs.writeFileSync(filePath, file.content, 'utf-8');
    }
  }

  public async downloadProject(project: ProjectStructure): Promise<void> {
    await this.saveProjectToWorkspace(project);
  }

  public getProjectTree(project: ProjectStructure): string {
    const tree: string[] = [];
    
    for (const file of project.files) {
      tree.push(`📄 ${file.path}`);
    }
    
    return tree.join('\n');
  }
}
