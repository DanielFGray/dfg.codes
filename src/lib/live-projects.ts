import { Option, Schema } from 'effect'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { runMoment } from '#~/components/page-motion.js'
import { ProjectList, type ProjectEncoded } from '#~/services/projects.js'

const ProjectListEncoded = Schema.toEncoded(ProjectList)
const decodeEvent = Schema.decodeUnknownOption(Schema.fromJsonString(ProjectListEncoded))
const sameList = Schema.toEquivalence(ProjectListEncoded)

type Projects = readonly ProjectEncoded[] | null

/**
 * The project list an open timeline shows: the loader's, until the server pushes a newer
 * one on `/api/projects/events` (docs/design/projects.md). A list that differs from the
 * one shown swaps in with the rows moment. The next loader result replaces a pushed list,
 * since it is at least as new.
 */
export function useLiveProjects(loaded: Projects): Projects {
  const [pushed, setPushed] = useState<{ over: Projects; list: Projects } | null>(null)
  const shown = pushed !== null && pushed.over === loaded ? pushed.list : loaded
  const current = useRef({ loaded, shown })
  useEffect(() => {
    current.current = { loaded, shown }
  })

  useEffect(() => {
    const source = new EventSource('/api/projects/events')
    source.addEventListener('projects', event => {
      const list = decodeEvent(event.data)
      if (Option.isNone(list)) return
      const now = current.current
      if (now.shown !== null && sameList(now.shown, list.value)) return
      runMoment('rows', () => flushSync(() => setPushed({ over: now.loaded, list: list.value })))
    })
    return () => source.close()
  }, [])

  return shown
}
