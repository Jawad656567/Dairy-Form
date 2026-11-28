import { forwardRef, useEffect } from 'react'
import { drawDiary } from '../lib/drawDiary'

const DiaryPreview = forwardRef(function DiaryPreview({ data }, ref) {
  useEffect(() => {
    if (data && ref.current) drawDiary(ref.current, data)
  }, [data, ref])
  return <canvas ref={ref} className="h-auto w-full rounded-lg border border-slate-200 bg-white shadow-sm" />
})
export default DiaryPreview
