import mammoth from 'mammoth'

export interface UploadedFile {
  id: string
  name: string
  type: string
  size: number
  content: string
  uploadedAt: Date
}

export interface FileParseResult {
  success: boolean
  content: string
  error?: string
}

export const SUPPORTED_TYPES = [
  'text/plain',
  'text/markdown',
  'text/html',
  'application/json',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword'
]

export const ALLOWED_EXTENSIONS = ['.txt', '.md', '.markdown', '.json', '.html', '.pdf', '.docx', '.doc']

export function isFileSupported(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase()
  return ALLOWED_EXTENSIONS.includes(`.${ext}`) || SUPPORTED_TYPES.includes(file.type)
}

export async function parseFile(file: File): Promise<FileParseResult> {
  const ext = file.name.split('.').pop()?.toLowerCase()
  
  switch (ext) {
    case 'txt':
    case 'md':
    case 'markdown':
    case 'json':
    case 'html':
      return await parseTextFile(file)
    
    case 'pdf':
      return await parsePdfFile(file)
    
    case 'docx':
      return await parseDocxFile(file)
    
    case 'doc':
      return {
        success: false,
        content: '',
        error: '不支持的文件格式: .doc (请使用.docx格式)'
      }
    
    default:
      return {
        success: false,
        content: '',
        error: `不支持的文件格式: .${ext}`
      }
  }
}

async function parseTextFile(file: File): Promise<FileParseResult> {
  try {
    const content = await file.text()
    
    // 确保返回的内容不为空
    if (!content || content.trim().length === 0) {
      return {
        success: false,
        content: '',
        error: '文件内容为空'
      }
    }
    
    return {
      success: true,
      content: content.trim()
    }
  } catch (error) {
    return {
      success: false,
      content: '',
      error: `读取文件失败: ${error instanceof Error ? error.message : '未知错误'}`
    }
  }
}

async function parsePdfFile(file: File): Promise<FileParseResult> {
  try {
    const arrayBuffer = await file.arrayBuffer()
    const content = await extractTextFromPdf(arrayBuffer)
    
    if (!content || content.trim().length === 0) {
      return {
        success: false,
        content: '',
        error: 'PDF文件内容为空或无法解析'
      }
    }
    
    return {
      success: true,
      content: content.trim()
    }
  } catch (error) {
    return {
      success: false,
      content: '',
      error: `解析PDF失败: ${error instanceof Error ? error.message : '未知错误'}`
    }
  }
}

async function parseDocxFile(file: File): Promise<FileParseResult> {
  try {
    const arrayBuffer = await file.arrayBuffer()
    const result = await mammoth.extractRawText({ arrayBuffer })
    const content = result.value
    
    if (!content || content.trim().length === 0) {
      return {
        success: false,
        content: '',
        error: 'DOCX文件内容为空或无法解析'
      }
    }
    
    return {
      success: true,
      content: content.trim()
    }
  } catch (error) {
    return {
      success: false,
      content: '',
      error: `解析DOCX失败: ${error instanceof Error ? error.message : '未知错误'}`
    }
  }
}

async function extractTextFromPdf(arrayBuffer: ArrayBuffer): Promise<string> {
  const uint8Array = new Uint8Array(arrayBuffer)
  let text = ''
  
  for (let i = 0; i < uint8Array.length; i++) {
    const byte = uint8Array[i]
    
    if (byte === 0x25 && uint8Array[i + 1] === 0x50 && 
        uint8Array[i + 2] === 0x44 && uint8Array[i + 3] === 0x46) {
      break
    }
    
    if (byte >= 0x20 && byte <= 0x7E) {
      text += String.fromCharCode(byte)
    }
  }
  
  if (!text || text.length < 10) {
    text = await parsePdfAsText(arrayBuffer)
  }
  
  return text.substring(0, 50000)
}

async function parsePdfAsText(arrayBuffer: ArrayBuffer): Promise<string> {
  const dataView = new DataView(arrayBuffer)
  let text = ''
  let i = 0
  
  while (i < dataView.byteLength - 1) {
    const byte = dataView.getUint8(i)
    
    if (byte === 0x4F && dataView.getUint8(i + 1) === 0x62 &&
        dataView.getUint8(i + 2) === 0x6A && dataView.getUint8(i + 3) === 0x65) {
      i += 4
      continue
    }
    
    if (byte >= 0x20 && byte <= 0x7E) {
      text += String.fromCharCode(byte)
    } else if (byte === 0x0A) {
      text += '\n'
    }
    
    i++
  }
  
  return text.substring(0, 50000)
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export function generateFileId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}
