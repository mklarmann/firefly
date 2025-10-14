import { useState } from 'react'
import type { Activity } from '../types/api'

export const useDragAndDrop = () => {
  const [draggedActivity, setDraggedActivity] = useState<Activity | null>(null)
  const [dropTargetDatabase, setDropTargetDatabase] = useState<string | null>(null)
  const [dropTargetActivity, setDropTargetActivity] = useState<Activity | null>(null)

  const handleDragStart = (activity: Activity) => (e: React.DragEvent) => {
    setDraggedActivity(activity)
    e.dataTransfer.effectAllowed = 'copy'
    e.dataTransfer.setData('text/plain', JSON.stringify(activity))
  }

  const handleDragEnd = () => {
    setDraggedActivity(null)
    setDropTargetDatabase(null)
    setDropTargetActivity(null)
  }

  const handleDragOver = (target: string | Activity) => (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'

    if (typeof target === 'string') {
      setDropTargetDatabase(target)
    } else {
      e.stopPropagation()
      setDropTargetActivity(target)
    }
  }

  const handleDragLeave = () => {
    setDropTargetDatabase(null)
    setDropTargetActivity(null)
  }

  return {
    draggedActivity,
    dropTargetDatabase,
    dropTargetActivity,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
  }
}
