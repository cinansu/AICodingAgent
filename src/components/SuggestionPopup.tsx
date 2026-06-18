import React from 'react'
import './SuggestionPopup.css'

interface SuggestionPopupProps {
  suggestion: string
  onClose: () => void
}

const SuggestionPopup: React.FC<SuggestionPopupProps> = ({ suggestion, onClose }) => {
  return (
    <div className="suggestion-popup-overlay">
      <div className="suggestion-popup">
        <div className="suggestion-header">
          <div className="suggestion-title">
            <img src="/icons/lightbulb.svg" className="suggestion-icon" alt="建议" />
            代码建议
          </div>
          <button
            className="suggestion-close"
            onClick={onClose}
            aria-label="关闭建议"
          >
            ×
          </button>
        </div>
        <div className="suggestion-content">
          <p>{suggestion}</p>
        </div>
        <div className="suggestion-footer">
          <button className="suggestion-button secondary" onClick={onClose}>
            稍后处理
          </button>
          <button className="suggestion-button primary" onClick={onClose}>
            我知道了
          </button>
        </div>
      </div>
    </div>
  )
}

export default SuggestionPopup