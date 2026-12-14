import { toast } from 'sonner'

export const copyText = async (text: string): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Content Copied To The Clipboard')
  } catch {
    toast.error('Could not copy to the clipboard')
  }
}
