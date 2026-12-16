'use strict'

// Plain JavaScript that every Node can read, so it can refuse an old one

const NEEDED = [22, 12]

// Null when this Node is new enough
const nodeVersionProblem = (version) => {
  const [major, minor] = version.split('.').map(Number)
  const isNewEnough =
    major > NEEDED[0] || (major === NEEDED[0] && minor >= NEEDED[1])
  if (isNewEnough) return null
  return `DevVault needs Node.js ${NEEDED.join('.')} or newer, and this is ${version}. Install a newer Node.js, then run this again.`
}

module.exports = { nodeVersionProblem }
