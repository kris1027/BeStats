# features/auth

Auth: the bodies of the four auth routes (`sign-in-screen.tsx`, `sign-up-screen.tsx`, `forgot-password-screen.tsx`, `reset-password-screen.tsx`; the routes in `app/` only render them) and `auth-errors.ts`. Every form is `ui/native/native-form.tsx` (see `apps/mobile/AGENTS.md`, Files). Read `apps/mobile/AGENTS.md` first; its app wide rules apply here. Paths are under `apps/mobile/src/`.

## Rules

- `auth-errors.ts`: `authErrorMessage`, `authErrorOutcome` and `newPasswordFailure` (the state for a refused new password, marking the password field as the web does; sign up, reset and Change password use it), which read a Supabase Auth error through core's `classifyAuthFailure`, the web's rule; the auth forms keep core's `AuthActionState` so each refusal marks the field the web marks.
- A form's request runs through `whileBusy` (`while-busy.ts`): it raises the busy flag, turns a throw into `onError`, and always drops the flag, so no form keeps a `try` with a `finally` that React Compiler cannot compile (scope M11). Change password, which has no `catch`, drops its flag in the promise's own `.finally()` instead.
- Password reset from the phone: `redirectTo` is `appResetRedirectUrl` of the `EXPO_PUBLIC_API_BASE_URL` origin, and the local Supabase allow list has only `localhost:3000/**`, so locally a reset works only from the simulator; a LAN IP build is refused.
