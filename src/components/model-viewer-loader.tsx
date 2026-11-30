'use client'

import dynamic from 'next/dynamic'
import type { ModelViewerProps } from '@/components/model-viewer'

// three.js (≈ 600 ko) n'est chargé que côté client, au moment où la visionneuse s'affiche.
const ModelViewer = dynamic<ModelViewerProps>(() => import('@/components/model-viewer'), {
  ssr: false,
  loading: () => (
    <div className="h-full min-h-56 w-full bg-gradient-to-b from-slate-50 to-slate-100 flex items-center justify-center">
      <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
    </div>
  ),
})

export default ModelViewer
