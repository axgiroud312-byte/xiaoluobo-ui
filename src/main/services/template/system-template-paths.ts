import { join } from 'path'
import { getPlatformPaths } from '../../platform/paths'

export const SYSTEM_TEMPLATE_FILES = {
  en: 'en.txt',
  ru: 'ru.txt',
  es: 'es.txt',
  title: 'title.txt'
} as const

export function getSystemTemplateFileName(id: string): string | null {
  return SYSTEM_TEMPLATE_FILES[id as keyof typeof SYSTEM_TEMPLATE_FILES] ?? null
}

export function getSystemTemplateReadPaths(fileName: string): string[] {
  const paths = getPlatformPaths()
  const resources = paths.getResourcesDir()

  return [
    join(paths.getUserDataDir(), 'templates', fileName),
    join(paths.getAppRoot(), 'templates', fileName),
    resources ? join(resources, 'templates', fileName) : null
  ].filter(Boolean) as string[]
}

export function getSystemTemplateWritePath(fileName: string): string {
  return join(getPlatformPaths().getUserDataDir(), 'templates', fileName)
}
