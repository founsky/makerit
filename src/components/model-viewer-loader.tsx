'use client'

import dynamic from 'next/dynamic'

const ModelViewer = dynamic(() => import('@/components/model-viewer'), {
  ssr: false,
  loading: () => (
    <div className="h-80 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl flex items-center justify-center">
      <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
    </div>
  ),
})

export default ModelViewer
