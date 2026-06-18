import React, { useState, useRef, useEffect } from 'react'
import SuggestionPopup from './SuggestionPopup'
import { callDeepSeekAPI, generateMockResponse, ChatMessage } from '../services/aiService'
import { parseProjectStructure, ProjectStructure } from '../services/codeRunner'
import FileUploader from './FileUploader'
import { UploadedFile } from '../services/fileService'
import './AIChat.css'

interface ApiSpec {
  method: string
  url: string
  headers: { key: string; value: string }[]
  body: string
  response?: any
}

interface AIChatProps {
  code: string
  language: string
  suggestion: string | null
  apiSpec: ApiSpec
  onSuggestionClose: () => void
  onCodeModify: (code: string) => void
  onApiSpecGenerated: (spec: ApiSpec | null) => void
  onProjectGenerated: (project: ProjectStructure | null) => void
}

interface Message {
  id: number
  type: 'user' | 'assistant'
  content: string
  timestamp: Date
  codeBlock?: string
  apiSpec?: ApiSpec
}

const AIChat: React.FC<AIChatProps> = ({
  code,
  suggestion,
  apiSpec,
  onSuggestionClose,
  onCodeModify,
  onApiSpecGenerated,
  onProjectGenerated
}) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      type: 'assistant',
      content: '你好！我是你的接口AI智能助手。我可以帮助你：\n\n**接口设计与测试**\n• 设计RESTful API接口\n• 生成接口文档\n• 生成接口测试用例\n• 自动填充接口测试参数\n\n**代码辅助**\n• 检查代码错误\n• 提供代码优化建议\n• 生成接口调用代码\n• 解释代码逻辑\n• 代码编译运行（支持Python/Java/C++/JavaScript）\n\n**项目生成**\n• 根据产品需求文档生成完整项目\n• 自动创建目录结构和所有文件\n• 支持下载完整项目包\n\n**文件处理**\n• 上传产品需求文档\n• 读取并分析文档内容\n• 根据文档内容生成代码或项目\n\n**示例请求**\n- "帮我设计一个用户管理API"\n- "生成登录接口文档"\n- "为这个接口生成Python调用代码"\n- "创建一个待办事项应用"\n- "根据这个需求文档生成完整项目"\n- "读取这个文件并分析"\n\n提示：在下方设置DeepSeek API密钥即可使用DeepSeek模型！',
      timestamp: new Date()
    }
  ])
  const [inputValue, setInputValue] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [apiKey, setApiKey] = useState<string>('')
  const [useGPT, setUseGPT] = useState(false)
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [selectedFileContent, setSelectedFileContent] = useState<string>('')
  const [showFileUploader, setShowFileUploader] = useState(false)
  const [isUploaderCollapsed, setIsUploaderCollapsed] = useState(false)
  const [showPresetQuestions, setShowPresetQuestions] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messageIds = useRef(2)

  // 预设问题列表
  const presetQuestions = [
    { text: '介绍网页功能', icon: '' },
    { text: 'DeepSeek接入教程', icon: '' },
    { text: '分析已上传文件', icon: '' },
    { text: '示例请求有哪些', icon: '' },
  ]

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // 输入框获得焦点时收缩文件上传框
  const handleInputFocus = () => {
    if (showFileUploader && uploadedFiles.length > 0) {
      setIsUploaderCollapsed(true)
    }
  }

  // 鼠标进入收缩的文件上传框时恢复
  const handleUploaderMouseEnter = () => {
    setIsUploaderCollapsed(false)
  }

  // 鼠标离开文件上传框时（可选：保持展开状态）
  const handleUploaderMouseLeave = () => {
    // 保持展开状态，不自动收缩
  }

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return

    const userMessage: Message = {
      id: messageIds.current++,
      type: 'user',
      content: inputValue,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsTyping(true)

    try {
      let response
      
      if (useGPT && apiKey) {
        const chatMessages: ChatMessage[] = messages.slice(-5).map(m => ({
          role: m.type,
          content: m.content
        }))
        chatMessages.push({ role: 'user', content: inputValue })
        
        const apiSpecStr = JSON.stringify(apiSpec)
        response = await callDeepSeekAPI(chatMessages, apiKey, code, apiSpecStr, selectedFileContent)
      } else {
        response = await generateMockResponse(inputValue, uploadedFiles)
      }

      const assistantMessage: Message = {
        id: messageIds.current++,
        type: 'assistant',
        content: response.content,
        timestamp: new Date(),
        codeBlock: response.codeBlock,
        apiSpec: response.apiSpec
      }
      setMessages(prev => [...prev, assistantMessage])

      if (response.codeBlock) {
        setTimeout(() => {
          const applyMessage: Message = {
            id: messageIds.current++,
            type: 'assistant',
            content: '代码已准备好，点击下方按钮应用到编辑器',
            timestamp: new Date()
          }
          setMessages(prev => [...prev, applyMessage])
        }, 300)
      }

      if (response.apiSpec) {
        setTimeout(() => {
          const applyMessage: Message = {
            id: messageIds.current++,
            type: 'assistant',
            content: '🔗 接口配置已准备好，点击下方按钮应用到测试面板',
            timestamp: new Date()
          }
          setMessages(prev => [...prev, applyMessage])
        }, 300)
      }

      const parsedProject = parseProjectStructure(response.content)
      if (parsedProject && parsedProject.files.length > 0) {
        setTimeout(() => {
          const projectMessage: Message = {
            id: messageIds.current++,
            type: 'assistant',
            content: `已生成项目结构！包含 ${parsedProject.files.length} 个文件。点击下方按钮查看项目结构。`,
            timestamp: new Date()
          }
          setMessages(prev => [...prev, projectMessage])
          onProjectGenerated(parsedProject)
        }, 500)
      }
    } catch (error) {
      const errorMessage: Message = {
        id: messageIds.current++,
        type: 'assistant',
        content: `发生错误: ${error instanceof Error ? error.message : '未知错误'}`,
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsTyping(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const handleApplyCode = (codeBlock: string) => {
    onCodeModify(codeBlock)
    const applyMessage: Message = {
      id: messageIds.current++,
      type: 'assistant',
      content: '代码已更新到编辑器中！',
      timestamp: new Date()
    }
    setMessages(prev => [...prev, applyMessage])
  }

  const handleApplyApiSpec = (spec: ApiSpec) => {
    onApiSpecGenerated(spec)
    const applyMessage: Message = {
      id: messageIds.current++,
      type: 'assistant',
      content: '接口配置已更新到测试面板！',
      timestamp: new Date()
    }
    setMessages(prev => [...prev, applyMessage])
  }

  const handleSaveApiKey = () => {
    if (apiKey) {
      localStorage.setItem('deepseek_api_key', apiKey)
      setUseGPT(true)
      setApiKeyModalOpen(false)
      const successMessage: Message = {
        id: messageIds.current++,
        type: 'assistant',
        content: 'API密钥已保存！现在将使用DeepSeek模型进行对话。',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, successMessage])
    }
  }

  const handleClearApiKey = () => {
    localStorage.removeItem('deepseek_api_key')
    setApiKey('')
    setUseGPT(false)
    const infoMessage: Message = {
      id: messageIds.current++,
      type: 'assistant',
      content: '已切换到离线模式，现在使用本地模拟响应。',
      timestamp: new Date()
    }
    setMessages(prev => [...prev, infoMessage])
  }

  const handleFileSelect = (file: UploadedFile) => {
    setSelectedFileContent(file.content)
    const fileMessage: Message = {
      id: messageIds.current++,
      type: 'assistant',
      content: `已读取文件: ${file.name} (${file.content.length} 字符)。现在你可以询问关于这个文件的问题，例如：\n- "分析这个需求文档"\n- "根据这个文档生成项目"\n- "总结这个文档的内容"`,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, fileMessage])
  }

  useEffect(() => {
    const savedKey = localStorage.getItem('deepseek_api_key')
    if (savedKey) {
      setApiKey(savedKey)
      setUseGPT(true)
    }
  }, [])

  return (
    <div className="ai-chat">
      {suggestion && (
        <SuggestionPopup
          suggestion={suggestion}
          onClose={onSuggestionClose}
        />
      )}

      {apiKeyModalOpen && (
        <div className="modal-overlay" onClick={() => setApiKeyModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3><img src="/icons/key.svg" className="modal-icon" alt="密钥" /> 设置DeepSeek API密钥</h3>
              <button className="modal-close" onClick={() => setApiKeyModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p>请输入你的DeepSeek API密钥：</p>
              <input
                type="password"
                className="api-key-input"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              />
              <p className="api-key-hint">
                你可以在 <a href="https://platform.deepseek.com/api-keys" target="_blank" rel="noopener noreferrer">DeepSeek平台</a> 获取API密钥
              </p>
            </div>
            <div className="modal-footer">
              <button className="modal-btn cancel" onClick={() => setApiKeyModalOpen(false)}>取消</button>
              <button className="modal-btn confirm" onClick={handleSaveApiKey}>保存</button>
            </div>
          </div>
        </div>
      )}

      <div className="chat-header">
        <div className="chat-title">
          <img src="/icons/robot.svg" className="chat-icon" alt="智能助手" />
          <span>智能助手</span>
        </div>
        <div className="chat-settings">
          <button 
            className={`mode-toggle ${useGPT ? 'gpt-mode' : 'mock-mode'}`}
            onClick={() => setApiKeyModalOpen(true)}
          >
            {useGPT ? (
              <>
                <img src="/icons/globe.svg" className="mode-icon" alt="DeepSeek" />
                <span>DeepSeek</span>
              </>
            ) : (
              <>
                <img src="/icons/globe-x.svg" className="mode-icon" alt="离线模式" />
                <span>离线模式</span>
              </>
            )}
          </button>
          {useGPT && (
            <button className="clear-key-btn" onClick={handleClearApiKey}>✕</button>
          )}
        </div>
        <div className={`chat-status ${useGPT ? 'gpt' : 'mock'}`}>
          {useGPT ? 'DeepSeek' : '离线'}
        </div>
      </div>

      {showFileUploader && (
        <FileUploader 
          files={uploadedFiles}
          onFilesChange={setUploadedFiles}
          onFileSelect={handleFileSelect}
          collapsed={isUploaderCollapsed}
          onMouseEnter={handleUploaderMouseEnter}
          onMouseLeave={handleUploaderMouseLeave}
        />
      )}

      {selectedFileContent && (
        <div className="selected-file-indicator">
          <span className="file-badge">
            <img src="/icons/file-code.svg" className="badge-icon" alt="文件" />
            已选择文件
          </span>
          <button className="clear-file-btn" onClick={() => setSelectedFileContent('')}>
            <img src="/icons/x-circle.svg" className="badge-icon" alt="清除" />
          </button>
        </div>
      )}

      <div className="chat-messages" onClick={handleInputFocus}>
        {messages.map((message) => (
          <div
            key={message.id}
            className={`message ${message.type}`}
          >
            <div className="message-content">
              <pre className="message-text">{message.content}</pre>
              {message.codeBlock && (
                <div className="code-suggestion">
                  <pre className="code-block"><code>{message.codeBlock}</code></pre>
                  <button
                    className="apply-code-btn"
                    onClick={() => handleApplyCode(message.codeBlock!)}
                  >
                    应用到编辑器
                  </button>
                </div>
              )}
              {message.apiSpec && (
                <div className="api-suggestion">
                  <div className="api-info">
                    <span className="api-method">{message.apiSpec.method}</span>
                    <span className="api-url">{message.apiSpec.url}</span>
                  </div>
                  <button
                    className="apply-api-btn"
                    onClick={() => handleApplyApiSpec(message.apiSpec!)}
                  >
                    🔗 应用到测试面板
                  </button>
                </div>
              )}
            </div>
            <div className="message-time">
              {message.timestamp.toLocaleTimeString()}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="message assistant typing">
            <div className="message-content">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 预设问题栏 - 仅离线模式显示 */}
      {!useGPT && (
        <div className="preset-questions-bar">
          <div className="preset-header" onClick={() => setShowPresetQuestions(!showPresetQuestions)}>
            <span className="preset-title">快捷问题</span>
            <span className={`preset-arrow ${showPresetQuestions ? 'expanded' : ''}`}>▼</span>
          </div>
          {showPresetQuestions && (
            <div className="preset-list">
              {presetQuestions.map((q, idx) => (
                <button
                  key={idx}
                  className="preset-btn"
                  onClick={() => {
                    setInputValue(q.text)
                  }}
                >
                  <span className="preset-text">{q.text}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="chat-input">
        <textarea
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyPress={handleKeyPress}
          onFocus={handleInputFocus}
          placeholder="输入你的请求... (Enter发送，Shift+Enter换行)"
          className="input-field"
          rows={3}
        />
        <div className="input-actions">
          <button
            onClick={() => setShowFileUploader(!showFileUploader)}
            className={`upload-toggle-btn ${showFileUploader ? 'active' : ''}`}
            title={showFileUploader ? '隐藏上传文件栏' : '显示上传文件栏'}
          >
            <img src="/icons/file-arrow-up.svg" className="action-icon" alt="上传文件" />
          </button>
          <button
            onClick={handleSendMessage}
            className="send-button"
            disabled={!inputValue.trim() || isTyping}
          >
            {isTyping ? '发送中...' : '发送'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default AIChat
