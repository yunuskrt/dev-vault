#!/usr/bin/env node
'use strict'

const { nodeVersionProblem } = require('./node-version')

// Before the CLI loads: `commander` 15 fails on an older Node
const problem = nodeVersionProblem(process.versions.node)
if (problem) {
  process.stderr.write(`✗ ${problem}\n`)
  process.exit(1)
}

require('../dist/cli.js')
