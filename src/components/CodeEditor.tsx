import React, { useEffect, useRef, useState } from 'react'
import Editor, { OnMount, OnChange } from '@monaco-editor/react'
import { runCode, RunResult } from '../services/codeRunner'
import './CodeEditor.css'

interface CodeEditorProps {
  code: string
  language: string
  onCodeChange: (code: string) => void
  onLanguageChange: (language: string) => void
  onSuggestion: (suggestion: string | null) => void
}

interface FileType {
  value: string
  label: string
  ext: string
  runnable: boolean
}

const fileTypes: FileType[] = [
  { value: 'python', label: 'Python (.py)', ext: '.py', runnable: true },
  { value: 'java', label: 'Java (.java)', ext: '.java', runnable: true },
  { value: 'cpp', label: 'C++ (.cpp)', ext: '.cpp', runnable: true },
  { value: 'javascript', label: 'JavaScript (.js)', ext: '.js', runnable: true },
  { value: 'c', label: 'C (.c)', ext: '.c', runnable: false },
  { value: 'h', label: 'C/C++ Header (.h)', ext: '.h', runnable: false },
  { value: 'hpp', label: 'C++ Header (.hpp)', ext: '.hpp', runnable: false },
]

const CodeEditor: React.FC<CodeEditorProps> = ({
  code,
  language,
  onCodeChange,
  onLanguageChange,
  onSuggestion
}) => {
  const editorRef = useRef<any>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastCodeRef = useRef('')
  const [consoleOutput, setConsoleOutput] = useState<string>('')
  const [isRunning, setIsRunning] = useState(false)
  const [runStatus, setRunStatus] = useState<'idle' | 'running' | 'success' | 'error'>('idle')
  const [panelHeight, setPanelHeight] = useState<number>(150)
  const [isResizing, setIsResizing] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const consoleRef = useRef<HTMLDivElement>(null)
  const resizeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const initialYRef = useRef(0)
  const initialPanelHeightRef = useRef(0)

  const MIN_PANEL_HEIGHT = 80
  const MAX_PANEL_HEIGHT = 400

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    if (containerRef.current) {
      initialYRef.current = e.clientY
      initialPanelHeightRef.current = panelHeight
      setIsDragging(true)
      setIsResizing(true)
    }
  }

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return

      try {
        const deltaY = initialYRef.current - e.clientY
        let newHeight = initialPanelHeightRef.current + deltaY

        newHeight = Math.max(MIN_PANEL_HEIGHT, Math.min(newHeight, MAX_PANEL_HEIGHT))

        setPanelHeight(newHeight)
      } catch (err) {
        console.warn('Resize error:', err)
        setIsDragging(false)
        setIsResizing(false)
      }
    }

    const handleMouseUp = () => {
      setIsDragging(false)
      setIsResizing(false)
    }

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging])

  useEffect(() => {
    const handleResize = () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current)
      }
      
      resizeTimeoutRef.current = setTimeout(() => {
        if (editorRef.current) {
          try {
            editorRef.current.layout()
          } catch (err) {
            console.warn('Editor layout error:', err)
          }
        }
      }, 100)
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (consoleRef.current) {
      consoleRef.current.scrollTop = consoleRef.current.scrollHeight
    }
  }, [consoleOutput])

  const handleEditorDidMount: OnMount = (editor) => {
    editorRef.current = editor
  }

  const handleEditorChange: OnChange = (value) => {
    const newCode = value || ''
    onCodeChange(newCode)
    lastCodeRef.current = newCode
    setConsoleOutput('')
    setRunStatus('idle')

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }

    debounceTimerRef.current = setTimeout(() => {
      checkCode(newCode)
    }, 20000)
  }

  const checkCode = (currentCode: string) => {
    if (!currentCode.trim()) {
      return
    }

    const suggestions = analyzeCode(currentCode, language)
    if (suggestions.length > 0) {
      onSuggestion(suggestions[0])
    }
  }

  const analyzeCode = (code: string, lang: string): string[] => {
    const suggestions: string[] = []

    if (lang === 'python') {
      if (code.includes('print') && !code.includes('print(')) {
        suggestions.push('print语句应该使用括号：print("Hello")')
      }
      if (code.includes('for ') && !code.includes(':')) {
        suggestions.push('for循环需要冒号结尾')
      }
      if (code.includes('if ') && !code.includes(':')) {
        suggestions.push('if语句需要冒号结尾')
      }
      if (code.includes('def ') && !code.includes(':')) {
        suggestions.push('函数定义需要冒号结尾')
      }
      if (code.includes('import ') && code.includes(',')) {
        suggestions.push('建议每个import语句只导入一个模块')
      }
      if (!code.includes('if __name__') && code.includes('def ')) {
        suggestions.push('建议添加 if __name__ == "__main__": 入口')
      }
    } else if (lang === 'java') {
      if (code.includes('public class') && !code.includes('{')) {
        suggestions.push('类定义需要大括号')
      }
      if (code.includes('public static void main') && !code.includes('String[] args')) {
        suggestions.push('main方法参数应该是String[] args')
      }
      if (code.includes('System.out.println') && !code.includes(';')) {
        suggestions.push('语句需要以分号结尾')
      }
      if (code.includes('int main')) {
        suggestions.push('Java的main方法应该是 public static void main(String[] args)')
      }
    } else if (lang === 'cpp' || lang === 'hpp') {
      if (code.includes('int main') && !code.includes('return 0;')) {
        suggestions.push('main函数应该返回0')
      }
      if (code.includes('cout') && !code.includes('std::')) {
        suggestions.push('cout需要使用std::前缀或using namespace std;')
      }
      if (!code.includes('#include <iostream>') && code.includes('cout')) {
        suggestions.push('使用cout需要包含头文件 #include <iostream>')
      }
      if (code.includes('class ') && !code.includes('{')) {
        suggestions.push('类定义需要大括号')
      }
    } else if (lang === 'c' || lang === 'h') {
      if (code.includes('int main') && !code.includes('return 0;')) {
        suggestions.push('main函数应该返回0')
      }
      if (code.includes('printf') && !code.includes('#include <stdio.h>')) {
        suggestions.push('使用printf需要包含头文件 #include <stdio.h>')
      }
      if (code.includes('scanf') && !code.includes('#include <stdio.h>')) {
        suggestions.push('使用scanf需要包含头文件 #include <stdio.h>')
      }
    }

    return suggestions
  }

  const handleRunCode = async () => {
    if (!code.trim()) {
      setConsoleOutput('请先输入代码')
      return
    }

    const currentLang = fileTypes.find(ft => ft.value === language)
    if (!currentLang?.runnable) {
      setConsoleOutput(`${currentLang?.label} 文件类型不支持直接运行`)
      return
    }

    setIsRunning(true)
    setRunStatus('running')
    setConsoleOutput(`正在执行${currentLang.label}代码...\n\n${code}\n\n--- 输出 ---\n`)

    try {
      const result: RunResult = await runCode(code, language)
      
      let output = ''
      if (result.executionTime) {
        output += `执行时间: ${result.executionTime}ms\n\n`
      }
      
      if (result.success) {
        setRunStatus('success')
        output += `执行成功\n\n${result.output}`
      } else {
        setRunStatus('error')
        output += `执行失败\n\n${result.output}`
      }
      
      setConsoleOutput(prev => prev + output)
    } catch (error) {
      setRunStatus('error')
      setConsoleOutput(prev => prev + `执行错误: ${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setIsRunning(false)
    }
  }

  const handleClearConsole = () => {
    setConsoleOutput('')
    setRunStatus('idle')
  }

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [])

  const getMonacoLanguage = (lang: string): string => {
    const langMap: { [key: string]: string } = {
      'python': 'python',
      'java': 'java',
      'cpp': 'cpp',
      'javascript': 'javascript',
      'c': 'c',
      'h': 'c',
      'hpp': 'cpp',
    }
    return langMap[lang] || 'python'
  }

  const currentFileType = fileTypes.find(ft => ft.value === language)

  return (
    <div className="code-editor">
      <div className="editor-header">
        <select
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          className="language-selector"
        >
          {fileTypes.map((ft) => (
            <option key={ft.value} value={ft.value}>
              {ft.label} {ft.runnable && ' ▶'}
            </option>
          ))}
        </select>
        <div className="editor-title">代码编辑器</div>
        <div className="editor-actions">
          {currentFileType?.runnable && (
            <button 
              className={`run-button ${isRunning ? 'running' : ''}`} 
              onClick={handleRunCode}
              disabled={isRunning}
            >
              {isRunning ? (
                <>
                  <img src="/icons/spinner.svg" className="btn-icon spinning" alt="执行中" />
                  执行中...
                </>
              ) : (
                <>
                  <img src="/icons/play.svg" className="btn-icon" alt="运行" />
                  运行
                </>
              )}
            </button>
          )}
          {consoleOutput && (
            <button className="clear-button" onClick={handleClearConsole}>
              <img src="/icons/trash-simple.svg" className="btn-icon" alt="清空" />
              清空
            </button>
          )}
        </div>
      </div>
      
      <div className="editor-body" ref={containerRef}>
        <div className="editor-container">
          <Editor
            height="100%"
            defaultLanguage="python"
            language={getMonacoLanguage(language)}
            value={code}
            onChange={handleEditorChange}
            onMount={handleEditorDidMount}
            theme="vs-dark"
            options={{
              minimap: { enabled: true },
              fontSize: 14,
              lineNumbers: 'on',
              roundedSelection: false,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 4,
              wordWrap: 'on',
              formatOnPaste: true,
              formatOnType: true,
              autoIndent: 'keep',
              suggest: {
                showKeywords: true,
                showMethods: true,
                showFunctions: true,
                showVariables: true,
                showConstants: true,
                showClasses: true,
                showStructs: true,
                showEnums: true,
                showInterfaces: true,
              },
              quickSuggestions: true,
              parameterHints: { enabled: true },
              contextmenu: true,
              folding: true,
              foldingHighlight: true,
              bracketPairColorization: { enabled: true },
              colorDecorators: true,
            }}
          />
        </div>
        
        <div 
          className={`resize-handle ${isResizing ? 'active' : ''}`}
          onMouseDown={handleMouseDown}
        >
          <div className="resize-bar"></div>
        </div>
        
        <div className="panel-container" style={{ height: `${panelHeight}px` }}>
          <div className="console-panel">
            <div className="panel-header">
              <img src="/icons/circles-four.svg" className="panel-icon" alt="控制台" />
              控制台
              {runStatus !== 'idle' && (
                <span className={`status-badge ${runStatus}`}>
                  {runStatus === 'running' && <img src="/icons/spinner.svg" className="status-icon spinning" alt="执行中" />}
                  {runStatus === 'success' && <img src="/icons/check-circle.svg" className="status-icon" alt="成功" />}
                  {runStatus === 'error' && <img src="/icons/x-circle.svg" className="status-icon" alt="错误" />}
                </span>
              )}
            </div>
            <div className="console-content" ref={consoleRef}>
              {consoleOutput || (
                <span className="console-placeholder">
                  {'>'}{'>'}{'>'} 准备就绪...
                  {currentFileType?.runnable && (
                    <span className="console-hint">点击「运行」按钮执行代码</span>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CodeEditor
