import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import { tags as t } from '@lezer/highlight'
import { codeColor as color } from '@/lib/code-editor/theme-colors'

// The colours themselves come from the chosen theme, as CSS variables
const STYLE = HighlightStyle.define([
  { tag: t.comment, color: color('comment') },
  {
    tag: [t.keyword, t.operatorKeyword, t.processingInstruction],
    color: color('keyword'),
  },
  {
    tag: [t.definitionKeyword, t.modifier, t.function(t.punctuation)],
    color: color('definition'),
  },
  { tag: t.operator, color: color('operator') },
  { tag: [t.string, t.special(t.string), t.url], color: color('string') },
  { tag: t.regexp, color: color('regexp') },
  { tag: t.escape, color: color('escape') },
  { tag: [t.number, t.color, t.unit], color: color('number') },
  {
    tag: [t.bool, t.null, t.atom, t.constant(t.variableName), t.monospace],
    color: color('constant'),
  },
  { tag: t.self, color: color('self') },
  {
    tag: [
      t.function(t.variableName),
      t.function(t.propertyName),
      t.function(t.definition(t.variableName)),
      t.function(t.definition(t.propertyName)),
      t.macroName,
    ],
    color: color('function'),
  },
  { tag: t.standard(t.variableName), color: color('builtin') },
  { tag: [t.className, t.typeName, t.namespace], color: color('type') },
  { tag: [t.tagName, t.quote], color: color('tag') },
  { tag: t.attributeName, color: color('attribute') },
  { tag: t.propertyName, color: color('property') },
  { tag: [t.variableName, t.labelName], color: color('variable') },
  { tag: t.punctuation, color: color('punctuation') },
  { tag: t.bracket, color: color('bracket') },
  { tag: t.meta, color: color('meta') },
  { tag: t.inserted, color: color('inserted') },
  { tag: t.changed, color: color('changed') },
  { tag: [t.deleted, t.invalid], color: color('invalid') },
  { tag: t.heading, color: color('heading'), fontWeight: 'bold' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.link, textDecoration: 'underline' },
])

export const codeHighlighting: Extension = syntaxHighlighting(STYLE)
