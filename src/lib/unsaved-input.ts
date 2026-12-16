let openForms = 0

// Call the answer once the form is saved, closed or clean again
export const markUnsaved = (): (() => void) => {
  openForms += 1
  let isDone = false

  return () => {
    if (isDone) return
    isDone = true
    openForms -= 1
  }
}

export const hasUnsavedInput = (): boolean => openForms > 0
