import { useState, useEffect, useRef, useCallback } from 'react'
import CodeEditor from './components/CodeEditor'
import AIChat from './components/AIChat'
import ApiTester from './components/ApiTester'
import ProjectExplorer from './components/ProjectExplorer'
import FileBrowser from './components/FileBrowser'
import { ProjectStructure, ProjectFile, downloadProject } from './services/codeRunner'
import './App.css'

interface ApiSpec {
  method: string
  url: string
  headers: { key: string; value: string }[]
  body: string
  response?: any
}

function App() {
  const [code, setCode] = useState('')
  const [language, setLanguage] = useState('python')
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const [hasError, setHasError] = useState(false)
  const [activeTab, setActiveTab] = useState<'code' | 'api'>('code')
  const [apiSpec, setApiSpec] = useState<ApiSpec>({
    method: 'GET',
    url: '',
    headers: [{ key: 'Content-Type', value: 'application/json' }],
    body: '{}'
  })
  const [project, setProject] = useState<ProjectStructure | null>(null)
  const [projectFiles, setProjectFiles] = useState<ProjectFile[]>([])
  const [selectedFile, setSelectedFile] = useState<ProjectFile | null>(null)
  
  // 可拖动面板状态
  const [fileBrowserWidth, setFileBrowserWidth] = useState(220)
  const [isDraggingFileBrowser, setIsDraggingFileBrowser] = useState(false)
  const fileBrowserMinWidth = 110 // 最小宽度为当前50%
  const fileBrowserMaxWidth = 300

  const handleCodeChange = (newCode: string) => {
    setCode(newCode)
  }

  const handleLanguageChange = (newLanguage: string) => {
    setLanguage(newLanguage)
  }

  const handleSuggestion = (suggestionText: string | null) => {
    setSuggestion(suggestionText)
  }

  const handleCodeModify = (newCode: string) => {
    setCode(newCode)
    setSuggestion(null)
  }

  const handleApiSpecUpdate = (spec: ApiSpec) => {
    setApiSpec(spec)
  }

  const handleGeneratedApiSpec = (spec: ApiSpec | null) => {
    if (spec) {
      setApiSpec(spec)
      setActiveTab('api')
    }
  }

  const handleProjectGenerated = (proj: ProjectStructure | null) => {
    setProject(proj)
    if (proj) {
      setProjectFiles(proj.files)
    }
  }

  const handleCloseProjectExplorer = () => {
    setProject(null)
  }

  const handleFileSelect = (file: ProjectFile) => {
    setSelectedFile(file)
    setCode(file.content)
    
    const ext = file.path.split('.').pop()?.toLowerCase()
    const extToLang: Record<string, string> = {
      py: 'python',
      js: 'javascript',
      ts: 'typescript',
      java: 'java',
      cpp: 'cpp',
      c: 'cpp',
      h: 'cpp',
      hpp: 'cpp',
      html: 'html',
      css: 'css',
      json: 'json',
      md: 'markdown',
      txt: 'plaintext',
    }
    setLanguage(extToLang[ext || ''] || 'python')
  }

  const handleClearProject = () => {
    setProjectFiles([])
    setSelectedFile(null)
    setCode('')
    setLanguage('python')
  }

  const handleDownloadProject = () => {
    if (projectFiles.length > 0) {
      const projectToDownload: ProjectStructure = {
        name: 'generated-project',
        description: 'Generated project',
        files: projectFiles
      }
      downloadProject(projectToDownload)
    }
  }

  // 文件浏览器面板拖动处理
  const handleFileBrowserMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsDraggingFileBrowser(true)
  }, [])

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDraggingFileBrowser) return
    
    const newWidth = Math.min(Math.max(e.clientX, fileBrowserMinWidth), fileBrowserMaxWidth)
    setFileBrowserWidth(newWidth)
  }, [isDraggingFileBrowser, fileBrowserMinWidth, fileBrowserMaxWidth])

  const handleMouseUp = useCallback(() => {
    setIsDraggingFileBrowser(false)
  }, [])

  useEffect(() => {
    if (isDraggingFileBrowser) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isDraggingFileBrowser, handleMouseMove, handleMouseUp])

  useEffect(() => {
    const errorHandler = (event: ErrorEvent) => {
      console.error('捕获到错误:', event.error)
      setHasError(true)
    }
    
    window.addEventListener('error', errorHandler)
    return () => window.removeEventListener('error', errorHandler)
  }, [])

  if (hasError) {
    return (
      <div className="error-fallback">
        <h2><img src="/icons/warning-circle.svg" className="error-icon" alt="错误" /> 出现了一些问题</h2>
        <p>请刷新页面重试</p>
        <button onClick={() => window.location.reload()} className="refresh-btn">
          刷新页面
        </button>
      </div>
    )
  }

  return (
    <div className="app">
      <div className="file-browser-panel" style={{ width: fileBrowserWidth }}>
        <FileBrowser
          files={projectFiles}
          selectedFile={selectedFile}
          onFileSelect={handleFileSelect}
          onClear={handleClearProject}
          onDownload={handleDownloadProject}
          isCollapsed={fileBrowserWidth < 150}
        />
      </div>
      
      <div 
        className={`panel-resizer ${isDraggingFileBrowser ? 'dragging' : ''}`}
        onMouseDown={handleFileBrowserMouseDown}
      />
      
      <div className="main-panel">
        <div className="panel-tabs">
          <button 
            className={`tab-btn ${activeTab === 'code' ? 'active' : ''}`}
            onClick={() => setActiveTab('code')}
          >
            <img src="/icons/file-code.svg" className="tab-icon" alt="代码编辑器" />
            代码编辑器
          </button>
          <button 
            className={`tab-btn ${activeTab === 'api' ? 'active' : ''}`}
            onClick={() => setActiveTab('api')}
          >
            <img src="/icons/link-simple.svg" className="tab-icon" alt="接口测试" />
            接口测试
          </button>
        </div>
        
        <div className="panel-content">
          {activeTab === 'code' ? (
            <CodeEditor
              code={code}
              language={language}
              onCodeChange={handleCodeChange}
              onLanguageChange={handleLanguageChange}
              onSuggestion={handleSuggestion}
            />
          ) : (
            <ApiTester
              apiSpec={apiSpec}
              onApiSpecUpdate={handleApiSpecUpdate}
            />
          )}
        </div>
      </div>
      
      <div className="chat-panel">
        <AIChat
          code={code}
          language={language}
          suggestion={suggestion}
          apiSpec={apiSpec}
          onSuggestionClose={() => setSuggestion(null)}
          onCodeModify={handleCodeModify}
          onApiSpecGenerated={handleGeneratedApiSpec}
          onProjectGenerated={handleProjectGenerated}
        />
      </div>

      <ProjectExplorer
        project={project}
        onClose={handleCloseProjectExplorer}
      />
    </div>
  )
}

export default App
