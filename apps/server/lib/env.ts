import { z } from "zod";

/**
 * The public Supabase config the `/api/v1` bearer client is built from
 * (`lib/supabase/bearer.ts`; AGENTS.md, Commands and repo facts).
 *
 * `NEXT_PUBLIC_*` values are inlined at build time, so only values that are
 * safe to publish may live here. The Supabase publishable key is one of them:
 * Row Level Security, not secrecy, is what protects user data (AGENTS.md
 * sections 5 and 11). The service role key and the TMDB token are server only
 * and must never be added to this file. The site URL is not here: only the
 * SEO routes read it, through `siteUrl()` in `lib/seo/site.ts`, so a missing
 * one never breaks the API (spec 0038).
 *
 * Each `process.env.X` is read as a literal property access, because Next.js
 * replaces those literals at build time and a dynamic lookup would miss them.
 *
 * Validation is lazy rather than at module load, so `pnpm build` succeeds in an
 * environment with no Supabase project configured. A missing or malformed value
 * fails loudly the first time a client is actually created.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .url(
      "NEXT_PUBLIC_SUPABASE_URL must be a valid URL, for example https://abcdefgh.supabase.co",
    )
    // The Supabase dashboard shows a RESTful endpoint ending in /rest/v1/, but
    // the client libraries append their own paths (/auth/v1, /rest/v1) to this
    // value. Pasting the RESTful form produces confusing PostgREST 404s on
    // every auth call, so reject a path outright rather than let it through.
    .refine(
      (value) => {
        // Zod runs this even when the URL check above has already failed, and
        // `new URL` would then throw a bare TypeError in place of the message
        // naming the variable. The URL check reports that case on its own.
        if (!URL.canParse(value)) return true;
        const path = new URL(value).pathname;
        return path === "" || path === "/";
      },
      {
        message:
          "NEXT_PUBLIC_SUPABASE_URL must be the project root URL with no path. Remove the trailing /rest/v1/ that the dashboard displays.",
      },
    ),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * Reads and validates the public environment variables.
 *
 * Call this wherever a Supabase client is created rather than reading
 * `process.env` directly, so a bad configuration surfaces in one place with a
 * message that names the offending variable.
 *
 * @returns The validated public environment.
 * @throws If a variable is missing or malformed. The message names each
 * offending variable and never includes its value, so it is safe in a log.
 */
export function getPublicEnv(): PublicEnv {
  const parsed = parsePublicEnv();

  if (!parsed.success) {
    throw new Error(
      `Invalid public environment configuration. ${describeProblems(parsed.error)}. Copy .env.example to .env.local and fill it in.`,
    );
  }

  return parsed.data;
}

function parsePublicEnv() {
  return publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}

/** Names which variables are wrong, never their values. */
function describeProblems(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
}
