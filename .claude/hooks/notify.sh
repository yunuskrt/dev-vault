#!/bin/bash
# macOS alert when Claude finishes or needs the user. Never blocks Claude.
export LC_ALL=en_US.UTF-8
command -v osascript >/dev/null && command -v jq >/dev/null || exit 0

input=$(cat)
field() { jq -r "$1 // empty" <<<"$input" 2>/dev/null; }

tool=$(field '.tool_name')
sound=Ping

case "$(field '.hook_event_name')" in
  Stop)
    sound=Glass
    title='Claude finished'
    [ "$(field '.background_tasks | length')" -gt 0 ] 2>/dev/null &&
      title='Claude paused: background work running'
    body=$(field '.last_assistant_message')
    ;;
  StopFailure)
    sound=Basso
    title='Claude stopped: error'
    body=$(field '.last_assistant_message // .error')
    ;;
  PreToolUse)
    title='Claude has a question'
    body=$(field '.tool_input.questions[0].question')
    ;;
  PermissionRequest)
    # Questions already alert through PreToolUse
    [ "$tool" = AskUserQuestion ] && exit 0
    title='Claude needs your approval'
    body="$tool: $(field '.tool_input | .description // .command // .file_path')"
    [ "$tool" = ExitPlanMode ] &&
      title='Claude has a plan to review' && body='Approve it or ask for changes'
    ;;
  *) exit 0 ;;
esac

body=$(tr -d '*`#' <<<"$body" | tr '\n' ' ')

osascript - "$title" "${body:0:160}" "$(basename "$(field '.cwd')")" "$sound" \
  >/dev/null 2>&1 <<'APPLESCRIPT'
on run {alertTitle, alertBody, project, alertSound}
  display notification alertBody with title alertTitle subtitle project sound name alertSound
end run
APPLESCRIPT
exit 0
