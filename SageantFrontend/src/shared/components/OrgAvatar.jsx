import { useState } from 'react'
import { initialsOf } from '@/shared/lib/format.js'
import './OrgAvatar.css'

// The organisation's logo, or its initials when there is no logo (or the link expired).
export default function OrgAvatar({ name, logoUrl, size = 'md', className = '' }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const showImage = logoUrl && failedUrl !== logoUrl
  return (
    <span className={`org-avatar org-avatar--${size}${showImage ? ' has-image' : ''} ${className}`} aria-hidden="true">
      {showImage ? (
        <img src={logoUrl} alt="" decoding="async" onError={() => setFailedUrl(logoUrl)} />
      ) : (
        <span>{initialsOf(name) || 'S'}</span>
      )}
    </span>
  )
}
