import { SignInForm } from './sign-in-form';

export default async function SignInPage({
  searchParams,
}: PageProps<'/sign-in'>) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex max-w-sm flex-col items-start gap-4 px-6 py-12">
      <h1 className="text-2xl font-semibold">Sign in to the Portal</h1>
      {error && (
        <p role="alert" className="text-destructive">
          {error === 'account_not_allowed'
            ? 'That GitHub account is not allowed. Choose a different account.'
            : 'Sign-in did not finish. Try again.'}
        </p>
      )}
      <SignInForm />
    </main>
  );
}
