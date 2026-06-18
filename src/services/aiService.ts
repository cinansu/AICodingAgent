export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface AIResponse {
  content: string
  codeBlock?: string
  apiSpec?: {
    method: string
    url: string
    headers: { key: string; value: string }[]
    body: string
  }
  shouldApply?: boolean
}

const SYSTEM_PROMPT = `你是一个专业的接口AI智能体助手，擅长：
1. 设计RESTful API接口
2. 生成接口文档
3. 生成接口测试用例
4. 生成多种编程语言的接口调用代码
5. 分析和优化代码
6. 根据产品需求文档生成完整的项目文件结构
7. 读取和分析用户上传的文档文件

请按照以下格式输出：

**接口设计请求**：
如果用户请求设计接口，输出格式：
INTERFACE_SPEC
{
  "method": "GET/POST/PUT/DELETE",
  "url": "/api/xxx",
  "headers": [{"key": "Content-Type", "value": "application/json"}],
  "body": "{...}"
}

然后提供详细的接口说明。

**代码生成请求**：
如果用户请求生成代码，用\`\`\`language\ncode\`\`\`格式包裹代码。

**项目生成请求**：
如果用户请求生成完整项目（如"帮我创建一个待办事项应用"、"根据这个需求文档生成项目"），请生成完整的项目文件结构。每个文件使用如下格式：

\`\`\`language filename/path
文件内容
\`\`\`

例如：
\`\`\`python src/main.py
def main():
    print("Hello World")

if __name__ == "__main__":
    main()
\`\`\`

\`\`\`python src/utils/helpers.py
def helper_function():
    return True
\`\`\`

确保包含项目所需的所有文件，包括：
- 主程序文件
- 配置文件
- 依赖文件（如requirements.txt, package.json等）
- README文档
- 测试文件（可选）

**文件分析请求**：
用户可能会上传文件并要求你读取或分析。请仔细阅读文件内容，并根据用户的问题进行回答。如果文件内容很长，请重点关注与用户问题相关的部分。

**其他请求**：
正常回复即可，保持友好自然。

用户上传的文件内容：
{FILE_CONTENT}

用户当前的代码编辑器内容：{CODE}
当前的接口配置：{API_SPEC}
`

export async function callDeepSeekAPI(
  messages: ChatMessage[],
  apiKey: string,
  code: string = '',
  apiSpec: string = '',
  fileContent: string = ''
): Promise<AIResponse> {
  const systemPrompt = SYSTEM_PROMPT
    .replace('{FILE_CONTENT}', fileContent || '无')
    .replace('{CODE}', code || '空')
    .replace('{API_SPEC}', apiSpec || '空')

  const requestMessages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...messages
  ]

  try {
    const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: requestMessages,
        temperature: 0.7,
        max_tokens: 2000
      })
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(`API请求失败: ${errorData.error?.message || response.statusText}`)
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content || ''

    return parseAIResponse(content)
  } catch (error) {
    console.error('DeepSeek API调用失败:', error)
    return {
      content: `抱歉，API调用失败，请检查你的API密钥是否正确。\n\n错误信息: ${error instanceof Error ? error.message : '未知错误'}`
    }
  }
}

function parseAIResponse(content: string): AIResponse {
  const interfaceMatch = content.match(/INTERFACE_SPEC\s*(\{[\s\S]*?\})/)
  if (interfaceMatch) {
    try {
      const apiSpec = JSON.parse(interfaceMatch[1])
      const cleanContent = content.replace(/INTERFACE_SPEC\s*\{[\s\S]*?\}\s*/, '')
      return {
        content: cleanContent || '接口配置已生成！',
        apiSpec: {
          method: apiSpec.method || 'GET',
          url: apiSpec.url || '',
          headers: apiSpec.headers || [{ key: 'Content-Type', value: 'application/json' }],
          body: apiSpec.body || '{}'
        },
        shouldApply: false
      }
    } catch {
      // JSON解析失败，返回原始内容
    }
  }

  const codeMatch = content.match(/```(\w+)\n([\s\S]*?)```/)
  if (codeMatch) {
    return {
      content: content,
      codeBlock: codeMatch[2],
      shouldApply: false
    }
  }

  return { content }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export async function generateMockResponse(
  prompt: string,
  files?: { name: string; type: string; size: number; content: string }[]
): Promise<AIResponse> {
  const lowerPrompt = prompt.toLowerCase()

  const PLATFORM_INTRO = `## 接口AI智能助手 - 功能介绍

本平台是一个集接口设计、测试、代码编写于一体的智能开发工具。

### 核心功能

**1. 接口测试器**
- 支持多种HTTP方法（GET、POST、PUT、DELETE等）
- 自定义请求头和请求体
- 实时查看响应结果
- 自动格式化JSON响应

**2. 代码编辑器**
- 多语言支持：Python、JavaScript、TypeScript、Java、C++、C
- 代码高亮与语法提示
- 一键运行代码

**3. AI智能助手**
- DeepSeek API 集成（需配置密钥）
- 文件分析与处理
- 代码生成与优化

**4. 文件浏览器**
- 项目结构可视化
- 文件快速预览

### 使用前提

要启用完整AI功能，请点击左上角「DeepSeek」切换到在线模式，并配置您的API密钥。`

  const API_TUTORIAL = `## DeepSeek API 接入教程

### 步骤一：获取API密钥

1. 访问 DeepSeek平台 (https://platform.deepseek.com/api_keys)
2. 注册/登录您的账号
3. 点击「创建密钥」

### 步骤二：配置到本平台

1. 点击界面左上角的「离线模式」按钮
2. 在弹出的输入框中粘贴您的API密钥
3. 点击「保存」

### 步骤三：验证连接

配置完成后，左上角会显示「DeepSeek」标识，表示已成功连接在线模式。`

  const analyzeFileContent = (file: { name: string; type: string; size: number; content: string }): string => {
    const { name, type, size, content } = file
    const ext = name.split('.').pop()?.toLowerCase() || ''
    let fileTypeInfo = ''
    let contentInfo = ''
    const textExtensions = ['txt', 'md', 'markdown', 'json', 'html', 'css', 'js', 'ts', 'py', 'java', 'cpp', 'c']
    const imageExtensions = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'svg', 'webp']
    const docExtensions = ['docx', 'pdf']
    
    if (textExtensions.includes(ext)) {
      fileTypeInfo = '文本文件'
      contentInfo = `字符量：${content.length} 字符`
    } else if (imageExtensions.includes(ext)) {
      fileTypeInfo = '图片文件'
      contentInfo = `图片大小：${formatBytes(size)}`
    } else if (docExtensions.includes(ext)) {
      fileTypeInfo = '文档文件'
      contentInfo = content ? `字符量：${content.length} 字符` : '内容已提取'
    } else {
      fileTypeInfo = '未知类型'
      contentInfo = `文件大小：${formatBytes(size)}`
    }
    return `文件分析报告\n\n文件：${name}\n类型：${type || '未知'} (.${ext})\n分类：${fileTypeInfo}\n大小：${formatBytes(size)}\n${contentInfo}`
  }

  const EXAMPLE_REQUESTS = `## 示例请求

在在线模式下，您可以尝试：接口设计、代码生成、文档生成、项目生成等。`

  if (lowerPrompt.includes('介绍') || lowerPrompt.includes('功能') || lowerPrompt.includes('网页') || lowerPrompt.includes('平台')) {
    return { content: PLATFORM_INTRO }
  }

  if (lowerPrompt.includes('教程') || lowerPrompt.includes('接入') || lowerPrompt.includes('api密钥') || lowerPrompt.includes('deepseek')) {
    return { content: API_TUTORIAL }
  }

  if (lowerPrompt.includes('分析') || lowerPrompt.includes('文件') || lowerPrompt.includes('上传')) {
    if (files && files.length > 0) {
      const analysis = files.map(f => analyzeFileContent(f)).join('\n\n---\n\n')
      return { content: `${analysis}\n\n---\n\n如需进一步处理，请切换到在线模式。` }
    } else {
      return { content: `文件分析功能\n\n当前没有已上传的文件。\n\n使用方法：\n1. 点击输入框左侧的图标展开上传面板\n2. 拖拽或选择文件上传\n3. 发送"分析已上传文件"请求` }
    }
  }

  if (lowerPrompt.includes('示例') || lowerPrompt.includes('例子') || lowerPrompt.includes('请求')) {
    return { content: EXAMPLE_REQUESTS }
  }

  return { content: `离线模式提示\n\n您当前处于离线模式，我只能提供预设功能。\n\n我能帮您：\n- 介绍本平台功能\n- 提供DeepSeek API接入教程\n- 分析已上传的文件\n\n---\n\n如需高级功能（设计API、生成代码等），请切换到在线模式。\n\n切换方式：点击左上角「离线模式」按钮，输入API密钥。` }
}
