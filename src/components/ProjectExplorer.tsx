import React, { useState } from 'react'
import { ProjectStructure, ProjectFile, downloadProject, downloadSingleFile } from '../services/codeRunner'
import './ProjectExplorer.css'

interface ProjectExplorerProps {
  project: ProjectStructure | null
  onClose: () => void
}

interface TreeNode {
  name: string
  path: string
  isDirectory: boolean
  children?: TreeNode[]
  file?: ProjectFile
}

const ProjectExplorer: React.FC<ProjectExplorerProps> = ({ project, onClose }) => {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set())
  const [selectedFile, setSelectedFile] = useState<ProjectFile | null>(null)

  if (!project) return null

  const buildTree = (files: ProjectFile[]): TreeNode[] => {
    const tree: TreeNode[] = []
    const pathMap = new Map<string, TreeNode>()

    files.forEach(file => {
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

  const renderTree = (nodes: TreeNode[], depth: number = 0) => {
    return nodes.map(node => (
      <div key={node.path}>
        <div
          className={`tree-node ${node.isDirectory ? 'directory' : 'file'}`}
          style={{ paddingLeft: `${depth * 16}px` }}
          onClick={() => {
            if (node.isDirectory) {
              toggleNode(node.path)
            } else if (node.file) {
              setSelectedFile(node.file)
            }
          }}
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
          <span className="tree-name">{node.name}</span>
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

  const tree = buildTree(project.files)

  return (
    <div className="project-explorer-overlay" onClick={onClose}>
      <div className="project-explorer" onClick={e => e.stopPropagation()}>
        <div className="explorer-header">
          <div className="explorer-title">
            <img src="/icons/folder.svg" className="title-icon" alt="项目" />
            {project.name}
          </div>
          <div className="explorer-actions">
            <button 
              className="action-btn download-all"
              onClick={() => downloadProject(project)}
            >
              <img src="/icons/arrow-circle-down.svg" className="action-icon" alt="下载" />
              下载全部
            </button>
            <button className="action-btn close" onClick={onClose}>
              <img src="/icons/x-circle.svg" className="action-icon" alt="关闭" />
            </button>
          </div>
        </div>

        <div className="explorer-body">
          <div className="file-tree">
            <div className="tree-header">
              <img src="/icons/folder.svg" className="file-icon" alt="文件夹" />
              项目结构 ({project.files.length} 个文件)
            </div>
            {renderTree(tree)}
          </div>

          <div className="file-preview">
            {selectedFile ? (
              <>
                <div className="preview-header">
                  <img src="/icons/file-code.svg" className="preview-icon" alt="文件" />
                  <span className="preview-name">{selectedFile.path}</span>
                  <button 
                    className="preview-download"
                    onClick={() => downloadSingleFile(selectedFile)}
                  >
                    <img src="/icons/arrow-circle-down.svg" className="action-icon" alt="下载" />
                  </button>
                </div>
                <pre className="preview-content">{selectedFile.content}</pre>
              </>
            ) : (
              <div className="preview-empty">
                <img src="/icons/file-code.svg" className="empty-icon" alt="空" />
                <p>选择文件查看内容</p>
              </div>
            )}
          </div>
        </div>

        <div className="explorer-footer">
          <span className="footer-info">
            📊 {project.files.length} 个文件
          </span>
        </div>
      </div>
    </div>
  )
}

export default ProjectExplorer
