export const authViews = ["sign-in", "forgot-password", "reset-password"] as const;
export type AuthViewName = (typeof authViews)[number];
