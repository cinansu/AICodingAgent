import * as vscode from 'vscode';
import axios from 'axios';

export interface RunResult {
  success: boolean;
  output: string;
  executionTime: number;
  returncode?: number;
}

export class CodeRunnerService {
  private baseUrl: string;

  constructor() {
    const config = vscode.workspace.getConfiguration('aiCodeAgent');
    this.baseUrl = config.get<string>('codeRunnerUrl', 'http://localhost:8000');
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
      if (language === 'javascript' && error.code === 'ECONNREFUSED') {
        return this.runJavaScriptInBrowser(code);
      }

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

  private async runJavaScriptInBrowser(code: string): Promise<RunResult> {
    return {
      success: false,
      output: 'JavaScript execution requires the backend service. Please start the backend server:\n\n1. Open a terminal\n2. Navigate to the backend folder\n3. Run: python app.py\n4. Make sure the backend is running on http://localhost:8000',
      executionTime: 0
    };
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