export interface RunResult {
  success: boolean
  output: string
  error?: string
  executionTime?: number
}

export interface ProjectFile {
  path: string
  content: string
}

export interface ProjectStructure {
  name: string
  description: string
  files: ProjectFile[]
}

const BACKEND_URL = 'http://localhost:8000'

async function runOnBackend(code: string, language: string): Promise<RunResult> {
  const startTime = Date.now()

  try {
    const response = await fetch(`${BACKEND_URL}/api/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, code })
    })

    if (!response.ok) {
      const errText = await response.text()
      return {
        success: false,
        output: `后端请求失败 (HTTP ${response.status})：${errText}\n\n请确认已启动后端服务：\n  cd backend\n  pip install -r requirements.txt\n  python app.py\n然后刷新浏览器重试。`,
        executionTime: Date.now() - startTime
      }
    }

    const data = await response.json()
    return {
      success: data.success,
      output: data.output || '(无输出)',
      executionTime: data.execution_time_ms ?? (Date.now() - startTime)
    }
  } catch (error) {
    return {
      success: false,
      output: `无法连接到后端服务 (${error instanceof Error ? error.message : '网络错误'})。\n\n请按以下步骤启动后端：\n  1. cd backend\n  2. pip install -r requirements.txt\n  3. python app.py\n启动成功后刷新浏览器重试。\n\n后端运行于 ${BACKEND_URL}`,
      executionTime: Date.now() - startTime
    }
  }
}

export async function runPythonCode(code: string): Promise<RunResult> {
  return runOnBackend(code, 'python')
}

export async function runJavaScriptCode(code: string): Promise<RunResult> {
  return runOnBackend(code, 'javascript')
}

export async function runJavaCode(code: string): Promise<RunResult> {
  return runOnBackend(code, 'java')
}

export async function runCppCode(code: string): Promise<RunResult> {
  return runOnBackend(code, 'cpp')
}

export async function runCode(code: string, language: string): Promise<RunResult> {
  switch (language.toLowerCase()) {
    case 'python':
    case 'py':
      return runPythonCode(code)
    case 'javascript':
    case 'js':
      return runJavaScriptCode(code)
    case 'java':
      return runJavaCode(code)
    case 'cpp':
    case 'c++':
    case 'cxx':
    case 'cc':
      return runCppCode(code)
    default:
      return {
        success: false,
        output: `不支持的语言: ${language}\n当前支持：python / javascript / java / cpp`,
        executionTime: 0
      }
  }
}

export function parseProjectStructure(response: string): ProjectStructure | null {
  const projectMatch = response.match(/PROJECT_STRUCTURE\s*(\{[\s\S]*?\})/)
  if (projectMatch) {
    try {
      return JSON.parse(projectMatch[1])
    } catch {
      return null
    }
  }
  
  return parseMarkdownProject(response)
}

function parseMarkdownProject(response: string): ProjectStructure | null {
  const files: ProjectFile[] = []
  const fileBlocks = response.match(/```(\w+)\s+(.+?)\n([\s\S]*?)```/g)
  
  if (fileBlocks) {
    fileBlocks.forEach(block => {
      const match = block.match(/```(\w+)\s+(.+?)\n([\s\S]*?)```/)
      if (match) {
        files.push({
          path: match[2].trim(),
          content: match[3].trim()
        })
      }
    })
  }
  
  if (files.length > 0) {
    return {
      name: 'generated-project',
      description: 'AI生成的项目',
      files
    }
  }
  
  return null
}

function crc32(data: Uint8Array): number {
  let crc = 0xFFFFFFFF
  const table: number[] = []
  
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
    }
    table[i] = c
  }
  
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8)
  }
  
  return (crc ^ 0xFFFFFFFF) >>> 0
}

function stringToUtf8(str: string): Uint8Array {
  const encoder = new TextEncoder()
  return encoder.encode(str)
}



export function generateProjectZip(project: ProjectStructure): Blob {
  const allData: number[] = []
  
  const localFileHeaders: { offset: number; fileName: string; content: Uint8Array }[] = []
  
  project.files.forEach(file => {
    const fileName = stringToUtf8(file.path)
    const fileContent = stringToUtf8(file.content)
    const crc = crc32(fileContent)
    const fileSize = fileContent.length
    
    localFileHeaders.push({
      offset: allData.length,
      fileName: file.path,
      content: fileContent
    })
    
    const localHeader: number[] = []
    
    localHeader.push(0x50, 0x4B, 0x03, 0x04)
    localHeader.push(0x14, 0x00)
    localHeader.push(0x00, 0x00)
    localHeader.push(0x00, 0x00)
    localHeader.push(0x00, 0x00)
    localHeader.push(0x00, 0x00)
    localHeader.push((crc & 0xFF), ((crc >> 8) & 0xFF), ((crc >> 16) & 0xFF), ((crc >> 24) & 0xFF))
    localHeader.push((fileSize & 0xFF), ((fileSize >> 8) & 0xFF), ((fileSize >> 16) & 0xFF), ((fileSize >> 24) & 0xFF))
    localHeader.push((fileSize & 0xFF), ((fileSize >> 8) & 0xFF), ((fileSize >> 16) & 0xFF), ((fileSize >> 24) & 0xFF))
    localHeader.push((fileName.length & 0xFF), ((fileName.length >> 8) & 0xFF))
    localHeader.push(0x00, 0x00)
    
    allData.push(...localHeader)
    allData.push(...fileName)
    allData.push(...fileContent)
  })
  
  const cdOffset = allData.length
  let cdSize = 0
  
  localFileHeaders.forEach((fileInfo) => {
    const fileName = stringToUtf8(fileInfo.fileName)
    const crc = crc32(fileInfo.content)
    const fileSize = fileInfo.content.length
    
    const headerLength = 46 + fileName.length
    cdSize += headerLength
    
    const centralHeader: number[] = []
    
    centralHeader.push(0x50, 0x4B, 0x01, 0x02)
    centralHeader.push(0x14, 0x00)
    centralHeader.push(0x14, 0x00)
    centralHeader.push(0x00, 0x00)
    centralHeader.push(0x00, 0x00)
    centralHeader.push(0x00, 0x00)
    centralHeader.push(0x00, 0x00)
    centralHeader.push((crc & 0xFF), ((crc >> 8) & 0xFF), ((crc >> 16) & 0xFF), ((crc >> 24) & 0xFF))
    centralHeader.push((fileSize & 0xFF), ((fileSize >> 8) & 0xFF), ((fileSize >> 16) & 0xFF), ((fileSize >> 24) & 0xFF))
    centralHeader.push((fileSize & 0xFF), ((fileSize >> 8) & 0xFF), ((fileSize >> 16) & 0xFF), ((fileSize >> 24) & 0xFF))
    centralHeader.push((fileName.length & 0xFF), ((fileName.length >> 8) & 0xFF))
    centralHeader.push(0x00, 0x00)
    centralHeader.push(0x00, 0x00)
    centralHeader.push(0x00, 0x00)
    centralHeader.push(0x00, 0x00)
    centralHeader.push(0x00, 0x00)
    centralHeader.push(0x00, 0x00)
    centralHeader.push((fileInfo.offset & 0xFF), ((fileInfo.offset >> 8) & 0xFF), ((fileInfo.offset >> 16) & 0xFF), ((fileInfo.offset >> 24) & 0xFF))
    
    allData.push(...centralHeader)
    allData.push(...fileName)
  })
  
  const endOfCentralDir: number[] = []
  
  endOfCentralDir.push(0x50, 0x4B, 0x05, 0x06)
  endOfCentralDir.push(0x00, 0x00)
  endOfCentralDir.push(0x00, 0x00)
  endOfCentralDir.push((project.files.length & 0xFF), ((project.files.length >> 8) & 0xFF))
  endOfCentralDir.push((project.files.length & 0xFF), ((project.files.length >> 8) & 0xFF))
  endOfCentralDir.push((cdSize & 0xFF), ((cdSize >> 8) & 0xFF), ((cdSize >> 16) & 0xFF), ((cdSize >> 24) & 0xFF))
  endOfCentralDir.push((cdOffset & 0xFF), ((cdOffset >> 8) & 0xFF), ((cdOffset >> 16) & 0xFF), ((cdOffset >> 24) & 0xFF))
  endOfCentralDir.push(0x00, 0x00)
  
  allData.push(...endOfCentralDir)
  
  const result = new Uint8Array(allData)
  return new Blob([result], { type: 'application/zip' })
}

export function downloadProject(project: ProjectStructure): void {
  const zipBlob = generateProjectZip(project)
  const url = URL.createObjectURL(zipBlob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${project.name}.zip`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function downloadSingleFile(file: ProjectFile): void {
  const blob = new Blob([file.content], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file.path.split('/').pop() || 'file.txt'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
