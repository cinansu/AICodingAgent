#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { DeepSeekCLIService, ProjectGeneratorCLI, CodeRunnerCLIService, CLIConfig, loadVSCodeConfig } from './services';

function printHelp() {
  console.log(`
AI Code Agent CLI

Usage:
  agent <command> [options]

Commands:
  chat              Chat with AI
  generate          Generate code
  analyze           Analyze code
  design            Design project structure
  run               Run code

Options:
  --api-key         DeepSeek API key (or set DEEPSEEK_API_KEY env var)
  --model           AI model (default: deepseek-chat)
  --max-tokens      Max tokens (default: 2048)
  --temperature     Temperature (default: 0.7)
  --input, -i       Input file
  --output, -o      Output directory/file
  --language, -l    Programming language
  --prompt, -p      Prompt text

Examples:
  agent chat --prompt "Explain Python decorators"
  agent generate --prompt "Create a Python web scraper" --language python --output scraper.py
  agent analyze --input app.py --language python
  agent design --input requirements.md --output my-project
  agent run --input main.py --language python

Environment Variables:
  DEEPSEEK_API_KEY  Your DeepSeek API key
`);
}

function parseArgs(args: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  let key = '';

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      key = arg.slice(2);
      result[key] = '';
    } else if (arg.startsWith('-')) {
      key = arg.slice(1);
      result[key] = '';
    } else if (key) {
      result[key] = arg;
      key = '';
    } else {
      result['command'] = arg;
    }
  }

  return result;
}

function getArg(args: Record<string, string>, ...keys: string[]): string {
  for (const key of keys) {
    if (args[key]) {
      return args[key];
    }
  }
  return '';
}

function getConfig(args: Record<string, string>): CLIConfig {
  const vscodeConfig = loadVSCodeConfig();
  
  return {
    apiKey: getArg(args, 'api-key', 'apiKey') || process.env.DEEPSEEK_API_KEY || vscodeConfig.apiKey || '',
    model: getArg(args, 'model') || vscodeConfig.model || 'deepseek-chat',
    maxTokens: parseInt(getArg(args, 'max-tokens', 'maxTokens') || `${vscodeConfig.maxTokens || 2048}`),
    temperature: parseFloat(getArg(args, 'temperature') || `${vscodeConfig.temperature || 0.7}`),
    codeRunnerUrl: getArg(args, 'runner-url', 'codeRunnerUrl') || vscodeConfig.codeRunnerUrl || 'http://localhost:8000'
  };
}

async function readInput(args: Record<string, string>): Promise<string> {
  const inputFile = getArg(args, 'input', 'i');
  if (inputFile) {
    if (fs.existsSync(inputFile)) {
      return fs.readFileSync(inputFile, 'utf-8');
    }
    console.error(`Error: Input file not found: ${inputFile}`);
    process.exit(1);
  }
  return getArg(args, 'prompt', 'p');
}

async function handleChat(args: Record<string, string>, config: CLIConfig) {
  const deepSeek = new DeepSeekCLIService(config);
  const prompt = await readInput(args);
  
  if (!prompt) {
    console.error('Error: Please provide --prompt or --input');
    process.exit(1);
  }

  console.log('🤖 Chatting with AI...\n');
  const response = await deepSeek.chat([{ role: 'user', content: prompt }]);
  console.log(response);
}

async function handleGenerate(args: Record<string, string>, config: CLIConfig) {
  const deepSeek = new DeepSeekCLIService(config);
  const prompt = await readInput(args);
  const language = getArg(args, 'language', 'l') || 'python';
  
  if (!prompt) {
    console.error('Error: Please provide --prompt or --input');
    process.exit(1);
  }

  console.log(`🚀 Generating ${language} code...\n`);
  const code = await deepSeek.generateCode(prompt, language);
  
  const output = getArg(args, 'output', 'o');
  if (output) {
    const outputPath = path.resolve(output);
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    fs.writeFileSync(outputPath, code, 'utf-8');
    console.log(`✅ Code saved to: ${outputPath}`);
  } else {
    console.log(code);
  }
}

async function handleAnalyze(args: Record<string, string>, config: CLIConfig) {
  const deepSeek = new DeepSeekCLIService(config);
  const inputFile = getArg(args, 'input', 'i');
  
  if (!inputFile || !fs.existsSync(inputFile)) {
    console.error('Error: Please provide a valid --input file');
    process.exit(1);
  }

  const code = fs.readFileSync(inputFile, 'utf-8');
  const language = getArg(args, 'language', 'l') || 'python';
  
  console.log(`🔍 Analyzing ${language} code...\n`);
  const analysis = await deepSeek.analyzeCode(code, language);
  console.log(analysis);
}

async function handleDesign(args: Record<string, string>, config: CLIConfig) {
  const deepSeek = new DeepSeekCLIService(config);
  const projectGenerator = new ProjectGeneratorCLI(deepSeek);
  
  const input = await readInput(args);
  if (!input) {
    console.error('Error: Please provide --prompt or --input');
    process.exit(1);
  }

  const output = getArg(args, 'output', 'o') || 'generated-project';
  
  console.log(`📐 Designing project structure...\n`);
  const project = await projectGenerator.generateProject(input);
  
  console.log(`📁 Project: ${project.name}`);
  console.log(`📝 Description: ${project.description}`);
  console.log(`\n📋 Files generated:`);
  console.log(projectGenerator.getProjectTree(project));
  
  await projectGenerator.saveProject(project, output);
  console.log(`\n✅ Project saved to: ${path.resolve(output)}`);
}

async function handleRun(args: Record<string, string>, config: CLIConfig) {
  const codeRunner = new CodeRunnerCLIService(config.codeRunnerUrl);
  const inputFile = getArg(args, 'input', 'i');
  
  if (!inputFile || !fs.existsSync(inputFile)) {
    console.error('Error: Please provide a valid --input file');
    process.exit(1);
  }

  const code = fs.readFileSync(inputFile, 'utf-8');
  const language = getArg(args, 'language', 'l') || 'python';
  
  console.log(`▶️ Running ${language} code...\n`);
  const result = await codeRunner.runCode(code, language);
  
  if (result.success) {
    console.log('=== Execution Successful ===');
  } else {
    console.log('=== Execution Failed ===');
  }
  console.log(result.output);
  console.log(`\n⏱️ Execution time: ${result.executionTime}ms`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const command = args['command'];

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    process.exit(0);
  }

  const config = getConfig(args);

  try {
    switch (command) {
      case 'chat':
        await handleChat(args, config);
        break;
      case 'generate':
        await handleGenerate(args, config);
        break;
      case 'analyze':
        await handleAnalyze(args, config);
        break;
      case 'design':
        await handleDesign(args, config);
        break;
      case 'run':
        await handleRun(args, config);
        break;
      default:
        console.error(`Unknown command: ${command}`);
        printHelp();
        process.exit(1);
    }
  } catch (error: any) {
    console.error(`\n❌ Error: ${error.message}`);
    process.exit(1);
  }
}

main();