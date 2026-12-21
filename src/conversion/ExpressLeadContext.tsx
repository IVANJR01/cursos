import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { ExpressStage } from '../lib/conversion'

type OpenOptions = {
  stage?: ExpressStage | ''
  courseSlug?: string
  source?: string
}

type Ctx = {
  open: boolean
  stage: ExpressStage | ''
  courseSlug: string
  source: string
  openLead: (options?: OpenOptions) => void
  closeLead: () => void
}

const ExpressLeadContext = createContext<Ctx>({
  open: false,
  stage: '',
  courseSlug: '',
  source: 'drawer',
  openLead: () => undefined,
  closeLead: () => undefined,
})

export function ExpressLeadProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [stage, setStage] = useState<ExpressStage | ''>('')
  const [courseSlug, setCourseSlug] = useState('')
  const [source, setSource] = useState('drawer')

  const openLead = useCallback((options?: OpenOptions) => {
    setStage(options?.stage ?? '')
    setCourseSlug(options?.courseSlug ?? '')
    setSource(options?.source ?? 'drawer')
    setOpen(true)
  }, [])

  const closeLead = useCallback(() => setOpen(false), [])

  const value = useMemo(
    () => ({ open, stage, courseSlug, source, openLead, closeLead }),
    [open, stage, courseSlug, source, openLead, closeLead],
  )

  return <ExpressLeadContext.Provider value={value}>{children}</ExpressLeadContext.Provider>
}

export function useExpressLead() {
  return useContext(ExpressLeadContext)
}
