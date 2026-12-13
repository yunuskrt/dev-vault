---
name: research
description: Run a research task to generate documentation
argument-hint: <prompt-name>
---

## Task

Execute research task: $ARGUMENTS

### Instructions

1. If no argument is provided, error: "Usage: /research <prompt-name>"
2. Look for the prompt file at `context/research/<prompt-name>.md`. If it is missing, error with that path
3. The prompt file should contain:
   - **Output**: where to write results. Default: `context/docs/<prompt-name>.md`
   - **Research**: what to investigate
   - **Include**: specific details to capture
   - **Sources**: files and tools to use
4. Research with the right tools:
   - Read the code, types and schemas involved
   - Look up current library docs rather than relying on memory
   - Where behaviour decides the answer, such as what Git does in a given state, run it in a temp directory and record the result and version
5. Write the findings to the output file, with sources
6. Summarize what was found, and any decision it leaves open

### Rules

- This command produces documentation only
- Do not modify source code
- Do not create branches or commits
- Never experiment in the user's real vault
