import { Suspense } from 'react';
import ResetPasswordForm from './ResetPasswordForm';

function LoadingFallback() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-primary/5 to-primary/10 dark:from-primary/20 dark:to-primary/10">
      <div className="w-full max-w-md p-6 text-center">Loading...</div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-primary/5 to-primary/10 dark:from-primary/20 dark:to-primary/10">
      <Suspense fallback={<LoadingFallback />}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
