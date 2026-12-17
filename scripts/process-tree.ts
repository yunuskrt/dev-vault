// Ends a program that was started in a group of its own, with its children

import { spawnSync } from 'node:child_process'

const isWindows = process.platform === 'win32'

// Only a person at a console can send one on Windows
export const CAN_SEND_CTRL_C = !isWindows

// For `spawn`: on Windows `detached` would only open another console
export const OWN_GROUP = { detached: !isWindows }

// Reaches the whole group, as from a terminal
export const sendCtrlC = (pid: number): void => {
  process.kill(-pid, 'SIGINT')
}

export const killTree = (pid: number): void => {
  if (isWindows) {
    spawnSync('taskkill', ['/pid', `${pid}`, '/T', '/F'], { stdio: 'ignore' })
  } else {
    process.kill(-pid, 'SIGKILL')
  }
}
