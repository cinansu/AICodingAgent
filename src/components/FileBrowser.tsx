import React, { useState } from 'react'
import { ProjectFile } from '../services/codeRunner'
import './FileBrowser.css'

interface TreeNode {
  name: string
  path: string
  isDirectory: boolean
  children?: TreeNode[]
  file?: ProjectFile
}

interface FileBrowserProps {
  files: ProjectFile[]
  selectedFile: ProjectFile | null
  onFileSelect: (file: ProjectFile) => void
  onClear: () => void
  onDownload: () => void
  isCollapsed?: boolean
}

const FileBrowser: React.FC<FileBrowserProps> = ({ files, selectedFile, onFileSelect, onClear, onDownload, isCollapsed = false }) => {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set())

  if (files.length === 0) {
    return (
      <div className="file-browser">
        <div className="browser-header">
          <img src="/icons/folder.svg" className="browser-icon" alt="文件浏览器" />
          <span className="browser-title">文件浏览器</span>
        </div>
        <div className="browser-empty">
          <img src="/icons/folder-dashed.svg" className="empty-icon" alt="空文件夹" />
          <p>暂无项目文件</p>
          <p className="empty-hint">使用AI生成项目后，文件将显示在这里</p>
        </div>
      </div>
    )
  }

  const buildTree = (fileList: ProjectFile[]): TreeNode[] => {
    const tree: TreeNode[] = []
    const pathMap = new Map<string, TreeNode>()

    fileList.forEach(file => {
      const parts = file.path.split('/')
      let currentPath = ''
      let parent: TreeNode | undefined

      parts.forEach((part, index) => {
        currentPath += (currentPath ? '/' : '') + part
        
        if (!pathMap.has(currentPath)) {
          const isDirectory = index < parts.length - 1
          const node: TreeNode = {
            name: part,
            path: currentPath,
            isDirectory,
            children: isDirectory ? [] : undefined,
            file: isDirectory ? undefined : file
          }
          pathMap.set(currentPath, node)

          if (parent) {
            parent.children = parent.children || []
            parent.children.push(node)
          } else {
            tree.push(node)
          }
        }

        parent = pathMap.get(currentPath)
      })
    })

    return tree
  }

  const toggleNode = (path: string) => {
    const newExpanded = new Set(expandedNodes)
    if (newExpanded.has(path)) {
      newExpanded.delete(path)
    } else {
      newExpanded.add(path)
    }
    setExpandedNodes(newExpanded)
  }

  const isExpanded = (path: string) => expandedNodes.has(path)

  const truncateFileName = (name: string, maxLength: number): string => {
    if (name.length <= maxLength) return name
    const ext = name.split('.').pop()
    const baseName = name.substring(0, name.lastIndexOf('.'))
    const truncatedBase = baseName.substring(0, maxLength - ext.length - 4) + '...'
    return `${truncatedBase}.${ext}`
  }

  const renderTree = (nodes: TreeNode[], depth: number = 0) => {
    return nodes.map(node => (
      <div key={node.path}>
        <div
          className={`tree-node ${node.isDirectory ? 'directory' : 'file'} ${selectedFile?.path === node.path ? 'selected' : ''}`}
          style={{ paddingLeft: `${depth * 12}px` }}
          onClick={() => {
            if (node.isDirectory) {
              toggleNode(node.path)
            } else if (node.file) {
              onFileSelect(node.file)
            }
          }}
          title={node.name}
        >
          <span className="tree-icon">
            {node.isDirectory ? (
              isExpanded(node.path) ? (
                <img src="/icons/folder.svg" className="file-icon expanded" alt="展开" />
              ) : (
                <img src="/icons/folder.svg" className="file-icon" alt="文件夹" />
              )
            ) : (
              <img src="/icons/file-code.svg" className="file-icon" alt="文件" />
            )}
          </span>
          <span className="tree-name">
            {isCollapsed ? truncateFileName(node.name, 10) : node.name}
          </span>
          {node.isDirectory && (
            <span className="tree-arrow">
              {isExpanded(node.path) ? '▼' : '▶'}
            </span>
          )}
        </div>
        {node.isDirectory && isExpanded(node.path) && node.children && (
          <div className="tree-children">
            {renderTree(node.children, depth + 1)}
          </div>
        )}
      </div>
    ))
  }

  const tree = buildTree(files)

  return (
    <div className="file-browser">
      <div className="browser-header">
        <img src="/icons/folder.svg" className="browser-icon" alt="项目文件" />
        <span className="browser-title">项目文件</span>
        <span className="file-count">{files.length} 个文件</span>
        <button className="download-btn" onClick={onDownload} title="下载项目">
          <img src="/icons/arrow-circle-down.svg" className="header-icon" alt="下载" />
        </button>
        <button className="clear-btn" onClick={onClear}>
          <img src="/icons/x-circle.svg" className="header-icon" alt="清除" />
        </button>
      </div>
      
      <div className="browser-content">
        {renderTree(tree)}
      </div>
    </div>
  )
}

export default FileBrowser
