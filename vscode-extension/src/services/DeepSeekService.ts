import * as vscode from 'vscode';
import axios from 'axios';

export class DeepSeekService {
  private baseUrl: string = 'https://api.deepseek.com/v1';

  public async chat(messages: Array<{ role: string; content: string }>): Promise<string> {
    const config = vscode.workspace.getConfiguration('aiCodeAgent');
    const apiKey = config.get<string>('apiKey', '');
    const model = config.get<string>('model', 'deepseek-chat');
    const maxTokens = config.get<number>('maxTokens', 2048);
    const temperature = config.get<number>('temperature', 0.7);

    if (!apiKey) {
      throw new Error('API key not configured. Please set aiCodeAgent.apiKey in settings.');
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
