import React, { useState } from 'react'
import './ApiTester.css'

interface ApiSpec {
  method: string
  url: string
  headers: { key: string; value: string }[]
  body: string
  response?: any
}

interface ApiTesterProps {
  apiSpec: ApiSpec
  onApiSpecUpdate: (spec: ApiSpec) => void
}

const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']

const ApiTester: React.FC<ApiTesterProps> = ({
  apiSpec,
  onApiSpecUpdate
}) => {
  const [response, setResponse] = useState<string>('')
  const [isLoading, setIsLoading] = useState(false)
  const [statusCode, setStatusCode] = useState<number | null>(null)
  const [responseTime, setResponseTime] = useState<number | null>(null)

  const handleMethodChange = (method: string) => {
    onApiSpecUpdate({ ...apiSpec, method })
  }

  const handleUrlChange = (url: string) => {
    onApiSpecUpdate({ ...apiSpec, url })
  }

  const handleHeaderChange = (index: number, key: string, value: string) => {
    const newHeaders = [...apiSpec.headers]
    newHeaders[index] = { key, value }
    onApiSpecUpdate({ ...apiSpec, headers: newHeaders })
  }

  const addHeader = () => {
    onApiSpecUpdate({
      ...apiSpec,
      headers: [...apiSpec.headers, { key: '', value: '' }]
    })
  }

  const removeHeader = (index: number) => {
    if (apiSpec.headers.length > 1) {
      const newHeaders = apiSpec.headers.filter((_, i) => i !== index)
      onApiSpecUpdate({ ...apiSpec, headers: newHeaders })
    }
  }

  const handleBodyChange = (body: string) => {
    onApiSpecUpdate({ ...apiSpec, body })
  }

  const validateJson = (text: string): boolean => {
    if (!text.trim()) return true
    try {
      JSON.parse(text)
      return true
    } catch {
      return false
    }
  }

  const sendRequest = async () => {
    if (!apiSpec.url.trim()) {
      setResponse('请输入请求URL')
      return
    }

    if (['POST', 'PUT', 'PATCH'].includes(apiSpec.method) && !validateJson(apiSpec.body)) {
      setResponse('请求体JSON格式错误')
      return
    }

    setIsLoading(true)
    setResponse('')
    setStatusCode(null)
    const startTime = Date.now()

    try {
      const headers: Record<string, string> = {}
      apiSpec.headers.forEach(h => {
        if (h.key.trim()) {
          headers[h.key] = h.value
        }
      })

      const mockResponse = generateMockResponse(apiSpec)
      await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000))
      
      setResponse(JSON.stringify(mockResponse.data, null, 2))
      setStatusCode(mockResponse.status)
      setResponseTime(Date.now() - startTime)
    } catch (error) {
      setResponse(`请求失败: ${error}`)
    } finally {
      setIsLoading(false)
    }
  }

  const generateMockResponse = (spec: ApiSpec) => {
    const responses: Record<string, { status: number; data: any }> = {
      '/api/users': {
        status: 200,
        data: {
          success: true,
          data: [
            { id: 1, name: '张三', email: 'zhangsan@example.com' },
            { id: 2, name: '李四', email: 'lisi@example.com' },
            { id: 3, name: '王五', email: 'wangwu@example.com' }
          ],
          total: 3,
          page: 1,
          size: 10
        }
      },
      '/api/users/1': {
        status: 200,
        data: {
          success: true,
          data: {
            id: 1,
            name: '张三',
            email: 'zhangsan@example.com',
            createdAt: '2024-01-15T10:30:00Z',
            updatedAt: '2024-01-20T14:45:00Z'
          }
        }
      },
      '/api/login': {
        status: 200,
        data: {
          success: true,
          token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
          expiresIn: 3600,
          user: { id: 1, name: '张三' }
        }
      },
      '/api/products': {
        status: 200,
        data: {
          success: true,
          data: [
            { id: 1, name: '产品A', price: 99.99, stock: 100 },
            { id: 2, name: '产品B', price: 199.99, stock: 50 },
            { id: 3, name: '产品C', price: 299.99, stock: 30 }
          ],
          total: 100,
          page: 1,
          size: 10
        }
      },
      '/api/orders': {
        status: 200,
        data: {
          success: true,
          data: [
            { id: 'ORD001', amount: 199.98, status: 'completed', createdAt: '2024-01-18T09:00:00Z' },
            { id: 'ORD002', amount: 99.99, status: 'pending', createdAt: '2024-01-19T15:30:00Z' }
          ]
        }
      }
    }

    const matchedKey = Object.keys(responses).find(key => spec.url.includes(key))
    if (matchedKey) {
      if (spec.method === 'POST' && spec.url.includes('/api/login')) {
        const body = JSON.parse(spec.body || '{}')
        if (body.username && body.password) {
          return responses['/api/login']
        }
        return { status: 401, data: { success: false, message: '用户名或密码错误' } }
      }
      if (spec.method === 'POST') {
        return {
          status: 201,
          data: {
            success: true,
            message: '创建成功',
            data: { id: Date.now(), ...JSON.parse(spec.body || '{}') }
          }
        }
      }
      if (spec.method === 'PUT') {
        return {
          status: 200,
          data: {
            success: true,
            message: '更新成功',
            data: { id: 1, ...JSON.parse(spec.body || '{}') }
          }
        }
      }
      if (spec.method === 'DELETE') {
        return {
          status: 200,
          data: { success: true, message: '删除成功' }
        }
      }
      return responses[matchedKey]
    }

    return {
      status: 200,
      data: {
        success: true,
        message: '请求成功',
        endpoint: spec.url,
        method: spec.method,
        timestamp: new Date().toISOString()
      }
    }
  }

  const copyResponse = () => {
    if (response) {
      navigator.clipboard.writeText(response)
    }
  }

  return (
    <div className="api-tester">
      <div className="api-header">
        <div className="api-title">
          <img src="/icons/link-simple.svg" className="api-icon" alt="API测试器" />
          API 接口测试器
        </div>
        <div className="api-status">就绪</div>
      </div>

      <div className="api-content">
        <div className="request-section">
          <div className="section-header">
            <img src="/icons/faders-horizontal.svg" className="section-icon" alt="请求" />
            请求配置
          </div>

          <div className="request-row">
            <select
              className="method-selector"
              value={apiSpec.method}
              onChange={(e) => handleMethodChange(e.target.value)}
            >
              {methods.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <input
              type="text"
              className="url-input"
              value={apiSpec.url}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="输入API URL，例如: https://api.example.com/users"
            />
            <button className="send-btn" onClick={sendRequest} disabled={isLoading}>
              {isLoading ? (
                <>
                  <img src="/icons/spinner.svg" className="btn-icon spinning" alt="发送中" />
                  发送中...
                </>
              ) : (
                <>
                  <img src="/icons/eject-simple.svg" className="btn-icon" alt="发送" />
                  发送
                </>
              )}
            </button>
          </div>

          <div className="headers-section">
            <div className="sub-section-header">
              <img src="/icons/browsers.svg" className="sub-icon" alt="请求头" />
              请求头
              <button className="add-header-btn" onClick={addHeader}>+ 添加</button>
            </div>
            {apiSpec.headers.map((header, index) => (
              <div key={index} className="header-row">
                <input
                  type="text"
                  className="header-key"
                  value={header.key}
                  onChange={(e) => handleHeaderChange(index, e.target.value, header.value)}
                  placeholder="键"
                />
                <input
                  type="text"
                  className="header-value"
                  value={header.value}
                  onChange={(e) => handleHeaderChange(index, header.key, e.target.value)}
                  placeholder="值"
                />
                <button
                  className="remove-header-btn"
                  onClick={() => removeHeader(index)}
                  disabled={apiSpec.headers.length <= 1}
                >
                  <img src="/icons/x-circle.svg" className="btn-icon" alt="删除" />
                </button>
              </div>
            ))}
          </div>

          {['POST', 'PUT', 'PATCH'].includes(apiSpec.method) && (
            <div className="body-section">
              <div className="sub-section-header">
                <img src="/icons/file.svg" className="sub-icon" alt="请求体" />
                请求体
                {apiSpec.body && !validateJson(apiSpec.body) && (
                  <span className="json-error">
                    <img src="/icons/x-circle.svg" className="error-icon" alt="错误" />
                    JSON格式错误
                  </span>
                )}
              </div>
              <textarea
                className="body-editor"
                value={apiSpec.body}
                onChange={(e) => handleBodyChange(e.target.value)}
                placeholder="输入JSON格式的请求体..."
                rows={6}
              />
            </div>
          )}
        </div>

        <div className="response-section">
          <div className="section-header">
            <img src="/icons/circles-four.svg" className="section-icon" alt="响应" />
            响应结果
            {response && (
              <button className="copy-btn" onClick={copyResponse}>
                <img src="/icons/browsers.svg" className="copy-icon" alt="复制" />
                复制
              </button>
            )}
          </div>

          {statusCode && (
            <div className="response-meta">
              <span className={`status-code ${statusCode >= 200 && statusCode < 300 ? 'success' : 'error'}`}>
                {statusCode}
              </span>
              <span className="response-time">响应时间: {responseTime}ms</span>
            </div>
          )}

          <div className="response-body">
            {response ? (
              <pre className="response-pre">{response}</pre>
            ) : (
              <div className="empty-response">
                <img src="/icons/diamonds-four.svg" className="empty-icon" alt="空响应" />
                <p>点击「发送」按钮开始测试接口</p>
                <p className="hint">支持 GET/POST/PUT/DELETE/PATCH 等HTTP方法</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ApiTester
