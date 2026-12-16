import React from 'react'
import AlertText from '@/components/dashboard/AlertText'
import type { SetupForm } from '@/hooks/useSetupForm'

type Props = {
  form: SetupForm
}

// What it is doing, read out, and a failure that no field is about
const SetupStatus = ({ form }: Props) => {
  return (
    <>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {form.working ?? ''}
      </p>
      {form.errors.form && <AlertText>{form.errors.form}</AlertText>}
    </>
  )
}

export default SetupStatus
