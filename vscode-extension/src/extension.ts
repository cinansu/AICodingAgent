import * as vscode from 'vscode';
import { AIChatPanel } from './panels/AIChatPanel';
import { SidebarProvider } from './views/SidebarProvider';
import { CodeRunnerService } from './services/CodeRunnerService';
import { DeepSeekService } from './services/DeepSeekService';
import { ProjectGenerator } from './services/ProjectGenerator';

let chatPanel: AIChatPanel | undefined;
let sidebarProvider: SidebarProvider | undefined;

export function activate(context: vscode.ExtensionContext) {
  console.log('AI Code Agent is now active!');

  // Initialize services
  const codeRunner = new CodeRunnerService();
  const deepSeek = new DeepSeekService();
  const projectGen = new ProjectGenerator(codeRunner);

  // Register sidebar provider
  sidebarProvider = new SidebarProvider(context.extensionUri, deepSeek, codeRunner, projectGen);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(SidebarProvider.viewType, sidebarProvider)
  );

  // Register command: Open Chat Panel
  context.subscriptions.push(
    vscode.commands.registerCommand('aiCodeAgent.openChat', () => {
      if (chatPanel && AIChatPanel.currentPanel) {
        chatPanel.reveal();
      } else {
        chatPanel = new AIChatPanel(context.extensionUri, deepSeek, codeRunner);
        context.subscriptions.push(chatPanel);
      }
    })
  );

  // Register command: Generate Project
  context.subscriptions.push(
    vscode.commands.registerCommand('aiCodeAgent.generateProject', async () => {
      const requirement = await vscode.window.showInputBox({
        prompt: 'Enter project requirement description',
        placeHolder: 'e.g., Create a Python web scraper',
        ignoreFocusOut: true
      });

      if (requirement) {
        await vscode.window.withProgress({
          location: vscode.ProgressLocation.Notification,
          title: 'Generating project...',
          cancellable: false
        }, async () => {
          try {
            const project = await projectGen.generateProject(requirement);
            
            vscode.window.showInformationMessage(
              `Project generated with ${project.files.length} files!`,
              'View Files'
            ).then(selection => {
              if (selection === 'View Files') {
                vscode.commands.executeCommand('aiCodeAgent.openChat');
              }
            });

            // Update sidebar
            if (sidebarProvider) {
              sidebarProvider.updateProject(project);
            }
          } catch (error) {
            vscode.window.showErrorMessage(`Failed to generate project: ${error}`);
          }
        });
      }
    })
  );

  // Register command: Analyze Code
  context.subscriptions.push(
    vscode.commands.registerCommand('aiCodeAgent.analyzeCode', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showWarningMessage('No active editor');
        return;
      }

      const document = editor.document;
      const code = document.getText();
      const language = document.languageId;

      await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: 'Analyzing code...',
        cancellable: false
      }, async () => {
        try {
          const analysis = await deepSeek.analyzeCode(code, language);
          
          // Create output channel for analysis
          const channel = vscode.window.createOutputChannel('AI Code Analysis');
          channel.clear();
          channel.appendLine('=== AI Code Analysis ===\n');
          channel.appendLine(analysis);
          channel.show();

        } catch (error) {
          vscode.window.showErrorMessage(`Failed to analyze code: ${error}`);
        }
      });
    })
  );

  // Register command: Run Code
  context.subscriptions.push(
    vscode.commands.registerCommand('aiCodeAgent.runCode', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showWarningMessage('No active editor');
        return;
      }

      const document = editor.document;
      const code = document.getText();
      
      let language: string;
      switch (document.languageId) {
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
          vscode.window.showWarningMessage(`Unsupported language: ${document.languageId}`);
          return;
      }

      await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: `Running ${language} code...`,
        cancellable: false
      }, async () => {
        try {
          const result = await codeRunner.runCode(code, language);
          
          const channel = vscode.window.createOutputChannel(`Code Output (${language})`);
          channel.clear();
          
          if (result.success) {
            channel.appendLine('=== Execution Successful ===\n');
          } else {
            channel.appendLine('=== Execution Failed ===\n');
          }
          
          channel.appendLine(result.output);
          channel.appendLine(`\nExecution time: ${result.executionTime}ms`);
          channel.show();

        } catch (error) {
          vscode.window.showErrorMessage(`Failed to run code: ${error}`);
        }
      });
    })
  );

  // Register command: Chat with Selection
  context.subscriptions.push(
    vscode.commands.registerCommand('aiCodeAgent.chatWithSelection', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        return;
      }

      const selection = editor.document.getText(editor.selection);
      if (!selection) {
        vscode.window.showWarningMessage('No text selected');
        return;
      }

      // Open chat panel with selection context
      if (!chatPanel) {
        chatPanel = new AIChatPanel(context.extensionUri, deepSeek, codeRunner);
        context.subscriptions.push(chatPanel);
      }
      
      chatPanel.addContextMessage(selection);
      chatPanel.reveal();
    })
  );

  // Register command: Insert Generated Code
  context.subscriptions.push(
    vscode.commands.registerCommand('aiCodeAgent.insertCode', async (code: string) => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showWarningMessage('No active editor');
        return;
      }

      if (code) {
        editor.edit(editBuilder => {
          const position = editor.selection.active;
          editBuilder.insert(position, code);
        });
        vscode.window.showInformationMessage('Code inserted successfully!');
      }
    })
  );

  // Register command: Download Project
  context.subscriptions.push(
    vscode.commands.registerCommand('aiCodeAgent.downloadProject', async () => {
      if (sidebarProvider) {
        const project = sidebarProvider.getCurrentProject();
        if (project) {
          await projectGen.downloadProject(project);
        } else {
          vscode.window.showWarningMessage('No project to download');
        }
      }
    })
  );

  // Show welcome message
  vscode.window.showInformationMessage(
    'AI Code Agent activated! Press Ctrl+Shift+A to open chat.',
    'Open Chat'
  ).then(selection => {
    if (selection === 'Open Chat') {
      vscode.commands.executeCommand('aiCodeAgent.openChat');
    }
  });
}

export function deactivate() {
  if (chatPanel) {
    chatPanel.dispose();
  }
  if (sidebarProvider) {
    sidebarProvider.dispose();
  }
}
