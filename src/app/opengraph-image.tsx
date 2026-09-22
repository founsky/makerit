import { ImageResponse } from 'next/og'

export const runtime = 'edge'

export const alt = 'MakerIt - La marketplace des makers d\'impression 3D en France'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #0f172a 0%, #312e81 50%, #1e1b4b 100%)',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            marginBottom: 32,
          }}
        >
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: 24,
              background: 'linear-gradient(135deg, #6366f1, #7c3aed)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 56,
              fontWeight: 800,
              color: 'white',
            }}
          >
            M
          </div>
          <div style={{ fontSize: 72, fontWeight: 800, color: 'white' }}>MakerIt</div>
        </div>
        <div style={{ fontSize: 34, color: '#c7d2fe', textAlign: 'center', padding: '0 80px' }}>
          La marketplace des makers d&apos;impression 3D en France
        </div>
      </div>
    ),
    { ...size }
  )
}
