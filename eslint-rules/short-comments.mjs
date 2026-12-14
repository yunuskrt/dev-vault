const MAX_LENGTH = 75
const DIRECTIVE = /^\s*(eslint-|@ts-|prettier-ignore)/

const isJsxComment = (comment, sourceCode) => {
  const before = sourceCode.getTokenBefore(comment)
  const after = sourceCode.getTokenAfter(comment)
  if (before?.value !== '{' || after?.value !== '}') return false

  const node = sourceCode.getNodeByRangeIndex(comment.range[0])
  return node?.type === 'JSXEmptyExpression'
}

const isAlone = (comment, sourceCode, isJsx) => {
  const before = sourceCode.lines[comment.loc.start.line - 1]
    .slice(0, comment.loc.start.column)
    .trim()

  return before === (isJsx ? '{' : '')
}

const shortComments = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Keep every comment to one short // line' },
    schema: [],
    messages: {
      block: 'Use one // line instead of a block comment.',
      long: `Keep the comment to ${MAX_LENGTH} characters. It has {{length}}.`,
      stacked:
        'Keep the comment to one line. Longer findings go in context/docs/.',
    },
  },
  create: (context) => ({
    'Program:exit': () => {
      const { sourceCode } = context
      let previous = null

      for (const comment of sourceCode.getAllComments()) {
        if (comment.type === 'Shebang' || DIRECTIVE.test(comment.value)) {
          previous = null
          continue
        }

        const { start, end } = comment.loc
        const length = sourceCode.getText(comment).length
        const isJsx =
          comment.type === 'Block' && isJsxComment(comment, sourceCode)

        if (comment.type === 'Block' && (start.line !== end.line || !isJsx)) {
          context.report({ loc: comment.loc, messageId: 'block' })
        } else if (length > MAX_LENGTH) {
          context.report({
            loc: comment.loc,
            messageId: 'long',
            data: { length },
          })
        }

        const isStackable =
          (comment.type === 'Line' || isJsx) &&
          isAlone(comment, sourceCode, isJsx)

        if (isStackable && previous?.loc.end.line === start.line - 1) {
          context.report({ loc: comment.loc, messageId: 'stacked' })
        }
        previous = isStackable ? comment : null
      }
    },
  }),
}

const devvault = { rules: { 'short-comments': shortComments } }

export default devvault
