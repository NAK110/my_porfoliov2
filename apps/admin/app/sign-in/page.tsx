import { SignInForm } from './sign-in-form';

export default async function SignInPage({
  searchParams,
}: PageProps<'/sign-in'>) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <SignInForm
        error={
          error &&
          (error === 'account_not_allowed'
            ? 'That GitHub account is not allowed. Choose a different account.'
            : 'Sign-in did not finish. Try again.')
        }
      />
    </main>
  );
}
