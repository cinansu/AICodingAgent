import React, { useState, useCallback, useRef } from 'react'
import { UploadedFile, isFileSupported, parseFile, formatFileSize, generateFileId } from '../services/fileService'
import './FileUploader.css'

interface FileUploaderProps {
  files: UploadedFile[]
  onFilesChange: (files: UploadedFile[]) => void
  onFileSelect: (file: UploadedFile) => void
  collapsed?: boolean
  onMouseEnter?: () => void
  onMouseLeave?: () => void
}

const FileUploader: React.FC<FileUploaderProps> = ({ 
  files, 
  onFilesChange, 
  onFileSelect,
  collapsed = false,
  onMouseEnter,
  onMouseLeave
}) => {
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string>('')
  const filesRef = useRef<UploadedFile[]>(files)
  
  // 保持 filesRef 与 files 同步
  filesRef.current = files

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    setError('')

    const droppedFiles = Array.from(e.dataTransfer.files)
    
    for (const file of droppedFiles) {
      await processFile(file)
    }
  }, [])

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || [])
    
    for (const file of selectedFiles) {
      await processFile(file)
    }
    
    e.target.value = ''
  }, [])

  const processFile = async (file: File) => {
    if (!isFileSupported(file)) {
      setError(`不支持的文件类型: ${file.name}`)
      return
    }

    setUploading(true)
    
    try {
      const result = await parseFile(file)
      
      if (result.success) {
        const uploadedFile: UploadedFile = {
          id: generateFileId(),
          name: file.name,
          type: file.type,
          size: file.size,
          content: result.content,
          uploadedAt: new Date()
        }
        
        // 使用函数式更新确保基于最新状态
        onFilesChange([...filesRef.current, uploadedFile])
        setError('')
      } else {
        setError(result.error || '解析文件失败')
      }
    } catch (err) {
      setError(`上传失败: ${err instanceof Error ? err.message : '未知错误'}`)
    } finally {
      setUploading(false)
    }
  }

  const removeFile = (fileId: string) => {
    const newFiles = filesRef.current.filter(f => f.id !== fileId)
    filesRef.current = newFiles
    onFilesChange(newFiles)
  }

  // 收缩状态下只显示文件列表
  if (collapsed) {
    return (
      <div 
        className="file-uploader collapsed"
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        <div className="uploader-header collapsed-header">
          <img src="/icons/file-arrow-up.svg" className="uploader-icon" alt="上传文件" />
          <span className="uploader-title">文件列表</span>
          <span className="uploader-count">{files.length} 个</span>
        </div>
        {files.length > 0 && (
          <div className="files-list collapsed-list">
            {files.slice(-3).map(file => (
              <div key={file.id} className="file-item collapsed-item">
                <img src="/icons/file-code.svg" className="file-icon" alt="文件" />
                <span className="file-name">{file.name}</span>
              </div>
            ))}
            {files.length > 3 && (
              <div className="more-files">还有 {files.length - 3} 个文件...</div>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="file-uploader">
        <div className="uploader-header">
          <img src="/icons/file-arrow-up.svg" className="uploader-icon" alt="上传文件" />
          <span className="uploader-title">上传文件</span>
          <span className="uploader-count">{files.length} 个文件</span>
        </div>

        <div
          className={`upload-area ${isDragging ? 'dragging' : ''} ${uploading ? 'uploading' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            type="file"
            className="file-input"
            multiple
            accept=".txt,.md,.markdown,.json,.html,.pdf,.docx,.doc"
            onChange={handleFileSelect}
          />
          
          {uploading ? (
            <div className="uploading-content">
              <img src="/icons/spinner.svg" className="uploading-icon spinning" alt="上传中" />
              <span className="uploading-text">正在解析文件...</span>
            </div>
          ) : (
            <div className="upload-content">
              <img src="/icons/plus-circle (1).svg" className="upload-icon" alt="上传" />
              <span className="upload-text">拖拽文件到这里或点击上传</span>
              <span className="upload-hint">支持: .txt .md .json .html .pdf .docx</span>
            </div>
          )}
        </div>

      {error && (
        <div className="upload-error">
          <img src="/icons/x-circle.svg" className="error-icon" alt="错误" />
          {error}
        </div>
      )}

      {files.length > 0 && (
        <div className="files-list">
          <div className="files-header">已上传文件</div>
          {files.map(file => (
            <div key={file.id} className="file-item">
              <img src="/icons/file-code.svg" className="file-icon" alt="文件" />
              <div className="file-info">
                <span className="file-name">{file.name}</span>
                <span className="file-meta">{formatFileSize(file.size)} · {file.content.length} 字符</span>
              </div>
              <button 
                className="file-action select"
                onClick={() => onFileSelect(file)}
              >
                <img src="/icons/sort-ascending.svg" className="action-icon" alt="读取" />
                读取
              </button>
              <button 
                className="file-action remove"
                onClick={() => removeFile(file.id)}
              >
                <img src="/icons/x-circle.svg" className="action-icon" alt="删除" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default FileUploader
