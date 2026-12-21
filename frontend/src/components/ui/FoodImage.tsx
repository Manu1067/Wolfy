import { useState } from 'react'

export function FoodImage({
  src,
  fallback,
  alt,
  className = '',
  loading = 'lazy',
}: {
  src: string
  fallback: string
  alt: string
  className?: string
  loading?: 'lazy' | 'eager'
}) {
  const [imgSrc, setImgSrc] = useState(src)
  return (
    <img
      src={imgSrc}
      alt={alt}
      loading={loading}
      className={className}
      onError={() => {
        if (imgSrc !== fallback) setImgSrc(fallback)
      }}
    />
  )
}
