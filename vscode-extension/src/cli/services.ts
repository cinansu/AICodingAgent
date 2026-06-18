import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';

export interface RunResult {
  success: boolean;
  output: string;
  executionTime: number;
  returncode?: number;
}

export interface ProjectFile {
  path: string;
  content: string;
}

export interface ProjectStructure {
  name: string;
  description: string;
  files: ProjectFile[];
}

export interface CLIConfig {
  apiKey: string;
  model: string;
  maxTokens: number;
  temperature: number;
  codeRunnerUrl: string;
}

export function loadVSCodeConfig(): Partial<CLIConfig> {
  const configPaths = [
    path.join(process.cwd(), '.vscode', 'settings.json'),
    path.join(require('os').homedir(), '.vscode', 'settings.json'),
    path.join(require('os').homedir(), 'AppData', 'Roaming', 'Code', 'User', 'settings.json')
  ];

  for (const configPath of configPaths) {
    if (fs.existsSync(configPath)) {
      try {
        const content = fs.readFileSync(configPath, 'utf-8');
        const settings = JSON.parse(content);
        
        let apiKey = '';
        let model = '';
        let maxTokens: number | undefined;
        let temperature: number | undefined;
        let codeRunnerUrl = '';

        if (settings['aiCodeAgent'] && typeof settings['aiCodeAgent'] === 'object') {
          const aiConfig = settings['aiCodeAgent'];
          apiKey = aiConfig.apiKey || '';
          model = aiConfig.model || '';
          maxTokens = aiConfig.maxTokens;
          temperature = aiConfig.temperature;
          codeRunnerUrl = aiConfig.codeRunnerUrl || '';
        } else {
          apiKey = settings['aiCodeAgent.apiKey'] || '';
          model = settings['aiCodeAgent.model'] || '';
          maxTokens = settings['aiCodeAgent.maxTokens'];
          temperature = settings['aiCodeAgent.temperature'];
          codeRunnerUrl = settings['aiCodeAgent.codeRunnerUrl'] || '';
        }

        if (apiKey) {
          return {
            apiKey,
            model: model || 'deepseek-chat',
            maxTokens: maxTokens || 2048,
            temperature: temperature || 0.7,
            codeRunnerUrl: codeRunnerUrl || 'http://localhost:8000'
          };
        }
      } catch {
        continue;
      }
    }
  }

  return {};
}

export class DeepSeekCLIService {
  private baseUrl: string = 'https://api.deepseek.com/v1';
  private config: CLIConfig;

  constructor(config: CLIConfig) {
    this.config = config;
  }

  public async chat(messages: Array<{ role: string; content: string }>): Promise<string> {
    const { apiKey, model, maxTokens, temperature } = this.config;

    if (!apiKey) {
      throw new Error('API key not configured. Set DEEPSEEK_API_KEY environment variable or use --api-key flag.');
    }

    try {
      const client = axios.create({
        baseURL: this.baseUrl,
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      const response = await client.post('/chat/completions', {
        model,
        messages,
        max_tokens: maxTokens,
        temperature,
        stream: false
      });

      const data = response.data as any;
      return data.choices[0].message.content;
    } catch (error: any) {
      if (error.response?.status === 401) {
        throw new Error('Invalid API key. Please check your DeepSeek API key.');
      }
      throw new Error(`API request failed: ${error.message}`);
    }
  }

  public async generateCode(prompt: string, language: string): Promise<string> {
    const systemPrompt = `You are a professional ${language} developer. Generate clean, efficient, and well-documented code. Only output the code without explanations.`;

    return this.chat([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt }
    ]);
  }

  public async analyzeCode(code: string, language: string): Promise<string> {
    const systemPrompt = `You are a code analysis expert. Analyze the provided code and provide insights about:
1. What the code does
2. Potential bugs or issues
3. Performance considerations
4. Suggestions for improvement`;

    return this.chat([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Please analyze this ${language} code:\n\n${code}` }
    ]);
  }

  public async generateProject(requirement: string): Promise<string> {
    const systemPrompt = `You are an expert software architect. Generate complete project structures based on requirements. Output in the following format for each file:

\`\`\`[language] [filepath]
[file content]
\`\`\`

Ensure all files are complete and functional.`;

    return this.chat([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Generate a complete project based on this requirement:\n\n${requirement}` }
    ]);
  }

  public async explainCode(code: string): Promise<string> {
    const systemPrompt = `You are a patient programming teacher. Explain the code clearly, line by line if needed, in a friendly and educational manner.`;

    return this.chat([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Please explain this code:\n\n${code}` }
    ]);
  }
}

export class CodeRunnerCLIService {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  public async runCode(code: string, language: string): Promise<RunResult> {
    try {
      const response = await axios.post(`${this.baseUrl}/api/run`, {
        language,
        code
      }, {
        timeout: 30000
      });
      const data = response.data as any;
      return {
        success: data.success,
        output: data.output || '',
        executionTime: data.execution_time_ms || 0,
        returncode: data.returncode
      };
    } catch (error: any) {
      if (error.code === 'ECONNREFUSED') {
        throw new Error('Code runner service is not available. Please start the backend server (python app.py in backend folder).');
      }

      if (error.response) {
        const errData = error.response.data as any;
        return {
          success: false,
          output: `Error: ${errData.detail || error.message}`,
          executionTime: 0
        };
      }

      throw new Error(`Failed to run code: ${error.message}`);
    }
  }

  public async checkStatus(): Promise<{ available: boolean; languages: string[] }> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/runner/status`, {
        timeout: 5000
      });
      const data = response.data as any;
      return {
        available: true,
        languages: data.available_languages || []
      };
    } catch {
      return {
        available: false,
        languages: []
      };
    }
  }
}

export class ProjectGeneratorCLI {
  private deepSeek: DeepSeekCLIService;

  constructor(deepSeek: DeepSeekCLIService) {
    this.deepSeek = deepSeek;
  }

  public async generateProject(requirement: string): Promise<ProjectStructure> {
    const response = await this.deepSeek.generateProject(requirement);
    const files = this.parseProjectFiles(response);
    
    const project: ProjectStructure = {
      name: this.extractProjectName(requirement),
      description: requirement,
      files
    };

    return project;
  }

  private parseProjectFiles(response: string): ProjectFile[] {
    const files: ProjectFile[] = [];
    
    const codeBlockRegex = /```(\w+)\s+([^\s]+)\n([\s\S]*?)```/g;
    let match;

    while ((match = codeBlockRegex.exec(response)) !== null) {
      const [, language, filepath, content] = match;
      const cleanedPath = filepath.trim();
      
      if (this.isValidFilePath(cleanedPath)) {
        files.push({
          path: cleanedPath,
          content: content.trim()
        });
      }
    }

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

  private isValidFilePath(path: string): boolean {
    if (!path) return false;
    if (path.length < 1) return false;
    if (path.length > 255) return false;
    if (path.match(/^[\[\]\{\}\(\)<>\/\\\|\*\?"]$/)) return false;
    if (path.match(/^[\.\s]+$/)) return false;
    return true;
  }

  private extractProjectName(requirement: string): string {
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

  public async saveProject(project: ProjectStructure, outputDir: string): Promise<void> {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    for (const file of project.files) {
      const filePath = path.join(outputDir, file.path);
      const fileDir = path.dirname(filePath);

      if (!fs.existsSync(fileDir)) {
        fs.mkdirSync(fileDir, { recursive: true });
      }

      fs.writeFileSync(filePath, file.content, 'utf-8');
    }
  }

  public getProjectTree(project: ProjectStructure): string {
    const tree: string[] = [];
    
    for (const file of project.files) {
      tree.push(`📄 ${file.path}`);
    }
    
    return tree.join('\n');
  }
}