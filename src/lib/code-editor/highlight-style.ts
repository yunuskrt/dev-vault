import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import { tags as t } from '@lezer/highlight'

// The drawer's GitHub colours, set for light and dark in the CSS module
const color = (role: string): string => `var(--code-${role})`

const STYLE = HighlightStyle.define([
  { tag: [t.comment, t.meta], color: color('comment') },
  {
    tag: [t.keyword, t.operatorKeyword, t.modifier, t.processingInstruction],
    color: color('keyword'),
  },
  {
    tag: [t.string, t.special(t.string), t.regexp, t.url],
    color: color('string'),
  },
  {
    tag: [
      t.number,
      t.bool,
      t.null,
      t.atom,
      t.self,
      t.constant(t.variableName),
      t.standard(t.variableName),
      t.monospace,
    ],
    color: color('constant'),
  },
  {
    tag: [
      t.function(t.variableName),
      t.function(t.propertyName),
      t.definition(t.function(t.variableName)),
      t.className,
      t.typeName,
      t.attributeName,
      t.macroName,
    ],
    color: color('entity'),
  },
  { tag: [t.tagName, t.quote, t.escape, t.inserted], color: color('tag') },
  {
    tag: [t.special(t.variableName), t.changed, t.labelName],
    color: color('variable'),
  },
  { tag: [t.invalid, t.deleted], color: color('invalid') },
  { tag: t.heading, color: color('constant'), fontWeight: 'bold' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.link, textDecoration: 'underline' },
])

export const codeHighlighting: Extension = syntaxHighlighting(STYLE)
