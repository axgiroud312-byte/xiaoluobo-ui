// styles：列出 400 种类目×风格组合

import type { Command } from 'commander'
import { DESIGN_CATEGORIES } from '@shared/constants/design-styles'
import { writeResult } from '../io/output'

export function registerStylesCommand(program: Command): void {
  const cmd = program.command('styles').description('设计风格库')

  cmd
    .command('list')
    .description('列出全部类目与风格；可用 --category 过滤')
    .option('--category <name>', '按类目名过滤')
    .action(async (opts) => {
      let list = DESIGN_CATEGORIES
      if (opts.category) {
        list = list.filter(c => c.name === opts.category || c.id === opts.category)
      }
      writeResult(list)
    })

  cmd
    .command('categories')
    .description('只列出 20 个类目名')
    .action(async () => {
      writeResult(DESIGN_CATEGORIES.map(c => ({ id: c.id, name: c.name, styleCount: c.styles.length })))
    })
}
