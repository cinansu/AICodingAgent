import * as vscode from 'vscode';
import * as path from 'path';
import { DeepSeekService } from '../services/DeepSeekService';
import { CodeRunnerService } from '../services/CodeRunnerService';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export class AIChatPanel {
  public static currentPanel: AIChatPanel | undefined;
  private readonly _panel: vscode.WebviewPanel;
  private readonly _extensionUri: vscode.Uri;
  private _disposables: vscode.Disposable[] = [];
  private messages: ChatMessage[] = [];
  private deepSeek: DeepSeekService;
  private codeRunner: CodeRunnerService;

  constructor(
    extensionUri: vscode.Uri,
    deepSeek: DeepSeekService,
    codeRunner: CodeRunnerService
  ) {
    this._extensionUri = extensionUri;
    this.deepSeek = deepSeek;
    this.codeRunner = codeRunner;

    this._panel = vscode.window.createWebviewPanel(
      'aiCodeAgentChat',
      'AI Code Agent',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.file(path.join(extensionUri.fsPath, 'media'))]
      }
    );

    AIChatPanel.currentPanel = this;

    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

    this._panel.webview.html = this._getHtmlForWebview();
    this._panel.webview.onDidReceiveMessage(
      async (message) => {
        try {
          switch (message.command) {
            case 'sendMessage':
              await this.handleUserMessage(message.text);
              break;
            case 'runCode':
              await this.handleRunCode(message.code, message.language);
              break;
            case 'insertCode':
              vscode.commands.executeCommand('aiCodeAgent.insertCode', message.code);
              break;
          }
        } catch (error) {
          const assistantMessage: ChatMessage = {
            role: 'assistant',
            content: `Extension error: ${error}`,
            timestamp: new Date().toISOString()
          };
          this.messages.push(assistantMessage);
          this.appendMessageToWebview(assistantMessage);
          this._panel.webview.postMessage({ type: 'thinking', value: false });
          this._panel.webview.postMessage({ type: 'sendState', disabled: false });
        }
      },
      null,
      this._disposables
    );
  }

  public addContextMessage(context: string) {
    this.messages.push({
      role: 'user',
      content: `Here is the selected code:\n\`\`\`\n${context}\n\`\`\`\n\nWhat would you like me to do with this code?`,
      timestamp: new Date().toISOString()
    });
    this.updateWebview();
  }

  public reveal() {
    this._panel.reveal();
  }

  private async handleUserMessage(text: string) {
    console.log('handleUserMessage called with:', text);
    const trimmedText = text.trim();
    if (!trimmedText) {
      this._panel.webview.postMessage({ type: 'sendState', disabled: false });
      return;
    }

    // Add user message
    this.messages.push({
      role: 'user',
      content: trimmedText,
      timestamp: new Date().toISOString()
    });

    const apiKey = vscode.workspace.getConfiguration('aiCodeAgent').get<string>('apiKey', '');
    if (!apiKey) {
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: 'Please configure your DeepSeek API Key first. Go to File > Preferences > Settings > AI Code Agent > apiKey.',
        timestamp: new Date().toISOString()
      };
      this.messages.push(assistantMessage);
      this.appendMessageToWebview(assistantMessage);
      vscode.window.showErrorMessage(assistantMessage.content);
      this._panel.webview.postMessage({ type: 'sendState', disabled: false });
      return;
    }

    // Show thinking indicator
    this._panel.webview.postMessage({ type: 'thinking', value: true });

    try {
      console.log('Calling deepSeek.chat with', this.messages.length, 'messages');
      const response = await this.deepSeek.chat(this.messages.map(m => ({
        role: m.role,
        content: m.content
      })));

      console.log('Received response:', response.substring(0, 100), '...');

      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: response,
        timestamp: new Date().toISOString()
      };

      this.messages.push(assistantMessage);

      this._panel.webview.postMessage({ type: 'thinking', value: false });
      this.appendMessageToWebview(assistantMessage);
    } catch (error) {
      console.error('Chat error:', error);
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: `Chat error: ${error}`,
        timestamp: new Date().toISOString()
      };
      this.messages.push(assistantMessage);
      this.appendMessageToWebview(assistantMessage);
      vscode.window.showErrorMessage(assistantMessage.content);
      this._panel.webview.postMessage({ type: 'thinking', value: false });
      this._panel.webview.postMessage({ type: 'sendState', disabled: false });
    }
  }

  private async handleRunCode(code: string, language: string) {
    try {
      const result = await this.codeRunner.runCode(code, language);
      
      this._panel.webview.postMessage({
        type: 'codeResult',
        success: result.success,
        output: result.output,
        executionTime: result.executionTime
      });
    } catch (error) {
      this._panel.webview.postMessage({
        type: 'codeError',
        error: String(error)
      });
    }
  }

  private updateWebview() {
    this._panel.webview.postMessage({
      type: 'messages',
      messages: this.messages
    });
  }

  private appendMessageToWebview(message: ChatMessage) {
    this._panel.webview.postMessage({
      type: 'appendMessage',
      message
    });
  }

  private _getHtmlForWebview(): string {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>AI Code Agent</title>
      <style>
        * {
          box-sizing: border-box;
        }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          margin: 0;
          padding: 0;
          background: #1e1e1e;
          color: #d4d4d4;
          height: 100vh;
          display: flex;
          flex-direction: column;
        }
        .header {
          background: #252526;
          padding: 12px 16px;
          border-bottom: 1px solid #3c3c3c;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .header-icon {
          font-size: 20px;
        }
        .header-title {
          font-size: 14px;
          font-weight: 600;
        }
        .messages {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
        }
        .message {
          margin-bottom: 16px;
          padding: 12px;
          border-radius: 8px;
        }
        .message.user {
          background: #007acc;
          color: white;
          margin-left: 40px;
        }
        .message.assistant {
          background: #2d2d2d;
          margin-right: 40px;
        }
        .message-content {
          white-space: pre-wrap;
          font-size: 13px;
          line-height: 1.5;
        }
        .message-time {
          font-size: 10px;
          opacity: 0.7;
          margin-top: 4px;
        }
        .code-block {
          background: #1e1e1e;
          border: 1px solid #3c3c3c;
          border-radius: 4px;
          padding: 12px;
          margin: 8px 0;
          overflow-x: auto;
        }
        .code-block pre {
          margin: 0;
          font-family: 'Consolas', 'Monaco', monospace;
          font-size: 12px;
        }
        .code-actions {
          margin-top: 8px;
          display: flex;
          gap: 8px;
        }
        .code-actions button {
          padding: 4px 12px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
        }
        .btn-run {
          background: #4ec9b0;
          color: #1e1e1e;
        }
        .btn-insert {
          background: #007acc;
          color: white;
        }
        .input-area {
          padding: 12px 16px;
          background: #252526;
          border-top: 1px solid #3c3c3c;
        }
        .input-container {
          display: flex;
          gap: 8px;
        }
        .input-field {
          flex: 1;
          padding: 10px 12px;
          background: #3c3c3c;
          border: 1px solid #555;
          border-radius: 6px;
          color: white;
          font-size: 13px;
          outline: none;
        }
        .input-field:focus {
          border-color: #007acc;
        }
        .send-btn {
          padding: 10px 20px;
          background: #007acc;
          border: none;
          border-radius: 6px;
          color: white;
          cursor: pointer;
          font-size: 13px;
          font-weight: 500;
        }
        .send-btn:hover {
          background: #005a9e;
        }
        .send-btn:disabled {
          background: #555;
          cursor: not-allowed;
        }
        .thinking {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px;
          color: #888;
          font-size: 13px;
        }
        .spinner {
          width: 16px;
          height: 16px;
          border: 2px solid #3c3c3c;
          border-top-color: #007acc;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <span class="header-icon">🤖</span>
        <span class="header-title">AI Code Agent</span>
      </div>
      
      <div class="messages" id="messages">
        <div class="message assistant">
          <div class="message-content">Hello! I'm your AI Code Agent. I can help you with:
    • Writing and explaining code
    • Generating complete projects
    • Analyzing and optimizing code
    • Running code in multiple languages

    What would you like to do?</div>
        </div>
      </div>
      
      <div class="thinking" id="thinking" style="display: none;">
        <div class="spinner"></div>
        <span>Thinking...</span>
      </div>
      
      <div class="input-area">
        <form class="input-container" id="chatForm">
          <input type="text" class="input-field" id="inputField" placeholder="Ask me anything about code..." />
          <button type="submit" class="send-btn" id="sendBtn">Send</button>
        </form>
      </div>

      <script>
        const vscode = acquireVsCodeApi();
        let messages = [];
        let messagesEl, inputField, sendBtn, thinkingEl, chatForm;

        function appendTextWithLineBreaks(parent, text) {
          const parts = String(text || '').split('\\n');
          parts.forEach((part, index) => {
            if (index > 0) {
              parent.appendChild(document.createElement('br'));
            }
            parent.appendChild(document.createTextNode(part));
          });
        }

        function renderMessage(msg) {
          const wrapper = document.createElement('div');
          wrapper.className = 'message ' + (msg.role === 'user' ? 'user' : 'assistant');

          const contentEl = document.createElement('div');
          contentEl.className = 'message-content';
          appendTextWithLineBreaks(contentEl, msg.content);

          const timeEl = document.createElement('div');
          timeEl.className = 'message-time';
          const date = msg.timestamp ? new Date(msg.timestamp) : new Date();
          timeEl.textContent = isNaN(date.getTime()) ? '' : date.toLocaleTimeString();

          wrapper.appendChild(contentEl);
          wrapper.appendChild(timeEl);
          return wrapper;
        }

        function updateMessages() {
          while (messagesEl.firstChild) {
            messagesEl.removeChild(messagesEl.firstChild);
          }
          messages.map(renderMessage).forEach((messageEl) => messagesEl.appendChild(messageEl));
          messagesEl.scrollTop = messagesEl.scrollHeight;
        }

        function sendMessage() {
          const text = inputField.value.trim();
          if (!text) return;

          console.log('Sending message:', text);
          messages.push({ role: 'user', content: text, timestamp: new Date().toISOString() });
          updateMessages();
          vscode.postMessage({ command: 'sendMessage', text });
          inputField.value = '';
          sendBtn.disabled = true;
        }

        function runCode(code, language) {
          vscode.postMessage({ command: 'runCode', code, language });
        }

        function insertCode(code) {
          vscode.postMessage({ command: 'insertCode', code });
        }

        function showWebviewError(error) {
          const target = messagesEl || document.getElementById('messages');
          if (!target) {
            return;
          }
          const wrapper = document.createElement('div');
          wrapper.className = 'message assistant';
          const content = document.createElement('div');
          content.className = 'message-content';
          content.textContent = 'Webview error: ' + (error && error.message ? error.message : String(error));
          wrapper.appendChild(content);
          target.appendChild(wrapper);
        }

        function init() {
          console.log('Initializing chat panel...');
          
          messagesEl = document.getElementById('messages');
          inputField = document.getElementById('inputField');
          sendBtn = document.getElementById('sendBtn');
          thinkingEl = document.getElementById('thinking');
          chatForm = document.getElementById('chatForm');

          if (!messagesEl || !inputField || !sendBtn || !thinkingEl || !chatForm) {
            console.error('Missing DOM elements:', { messagesEl, inputField, sendBtn, thinkingEl, chatForm });
            return;
          }

          chatForm.addEventListener('submit', (e) => {
            e.preventDefault();
            sendMessage();
          });

          window.addEventListener('message', (event) => {
            const data = event.data;
            
            if (data.type === 'thinking') {
              thinkingEl.style.display = data.value ? 'flex' : 'none';
              sendBtn.disabled = data.value;
            } else if (data.type === 'sendState') {
              sendBtn.disabled = data.disabled;
            } else if (data.type === 'messages') {
              messages = data.messages;
              updateMessages();
              if (!data.messages.some(m => m.role === 'assistant' && m.content.includes('Thinking'))) {
                sendBtn.disabled = false;
              }
            } else if (data.type === 'appendMessage') {
              messages.push(data.message);
              messagesEl.appendChild(renderMessage(data.message));
              messagesEl.scrollTop = messagesEl.scrollHeight;
              sendBtn.disabled = false;
            } else if (data.type === 'codeResult') {
              const resultMsg = {
                role: 'assistant',
                content: data.success 
                  ? \`Code executed successfully in \${data.executionTime}ms:\\n\\n\` + data.output
                  : \`Execution failed:\\n\\n\` + data.output,
                timestamp: new Date().toISOString()
              };
              messages.push(resultMsg);
              updateMessages();
              sendBtn.disabled = false;
            }
          });

          console.log('Chat panel initialized successfully');
        }

        window.addEventListener('error', (event) => showWebviewError(event.error || event.message));
        window.addEventListener('unhandledrejection', (event) => showWebviewError(event.reason));
        init();
      </script>
    </body>
    </html>`;
  }


  public dispose() {
    AIChatPanel.currentPanel = undefined;
    this._panel.dispose();
    while (this._disposables.length) {
      const disposable = this._disposables.pop();
      if (disposable) {
        disposable.dispose();
      }
    }
  }
}
