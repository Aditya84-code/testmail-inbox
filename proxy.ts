import { auth } from "@/lib/auth/server";

// /api/sync is excluded in the matcher below (it checks CRON_SECRET itself),
// and so are the app icons, so the sign-in page can show them.
// Every page and API route needs a session. /api/auth/* and the auth views
// (sign-in, forgot-password, reset-password, ...) are public by default.
export default auth.middleware({
  loginUrl: "/auth/sign-in",
});

export const config = {
  matcher: ["/((?!api/sync|_next/static|_next/image|favicon.ico|icon.svg|apple-icon).*)"],
};
