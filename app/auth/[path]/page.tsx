import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AuthView } from "@/components/auth/auth-view";
import { authViews, type AuthViewName } from "@/components/auth/views";

export const metadata = { title: "Sign in · Testmail Inbox" };

export function generateStaticParams() {
  return authViews.map((path) => ({ path }));
}

type Params = Promise<{ path: string }>;

// The App Shell is shared by every /auth/* link, so `params` must be read
// inside a Suspense boundary (partialPrefetching is on in next.config.ts).
export default function AuthPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <AuthRoute params={params} />
    </Suspense>
  );
}

async function AuthRoute({ params }: { params: Params }) {
  const { path } = await params;
  if (!(authViews as readonly string[]).includes(path)) notFound();
  return <AuthView view={path as AuthViewName} />;
}
