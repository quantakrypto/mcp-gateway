import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { SignOutButton } from "./SignOutButton";
import { CopyButton } from "./CopyButton";

/**
 * Gateway root. When signed in, shows a small dashboard (who you are + how to
 * connect an MCP client + sign out); otherwise the marketing landing. In the
 * quantakrypto brand.
 */
export default async function Home() {
  const base = process.env.BETTER_AUTH_URL ?? "https://mcp.quantakrypto.com";
  const command = `claude mcp add --transport http quantakrypto ${base}/mcp`;
  const session = await auth.api.getSession({ headers: await headers() });

  return (
    <main className="relative flex min-h-dvh items-center justify-center px-5 py-16">
      <div className="bg-grid pointer-events-none absolute inset-0 -z-10 opacity-60" aria-hidden />
      <div className="w-full max-w-[42rem]">
        <span className="eyebrow">quantakrypto MCP</span>

        {session?.user ? (
          <>
            <h1 className="mt-3 font-display text-4xl leading-[1.05] text-ink sm:text-5xl">
              You&rsquo;re signed in
            </h1>
            <p className="mt-4 text-lg text-muted">
              Signed in as <span className="text-ink">{session.user.email}</span>. Add the hosted
              MCP to your AI coding agent:
            </p>

            <div className="card mt-6 flex items-center justify-between gap-4 p-4">
              <code className="overflow-x-auto whitespace-nowrap font-mono text-sm text-ink">
                {command}
              </code>
              <CopyButton text={command} />
            </div>

            <p className="mt-4 text-sm leading-relaxed text-muted">
              Or add <code className="font-mono text-ink">{base}/mcp</code> as an HTTP MCP server in
              Cursor or VS Code. When your client runs the OAuth flow you&rsquo;ll approve access in
              one click — you&rsquo;re already signed in — and it stores a 30-day token.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="https://quantakrypto.com/mcp"
                className="inline-flex items-center rounded-none border border-indigo bg-indigo px-6 py-3 font-mono text-[0.85rem] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:bg-cyan-deep"
              >
                Connection guide
              </a>
              <SignOutButton />
            </div>
          </>
        ) : (
          <>
            <h1 className="mt-3 font-display text-4xl leading-[1.05] text-ink sm:text-5xl">
              Hosted MCP gateway
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-muted">
              An OAuth-gated Model Context Protocol endpoint for AI coding agents. Sign in to obtain
              a 30-day token, then point your client at{" "}
              <code className="font-mono text-[0.95em] text-ink">{base}/mcp</code>.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="/sign-in"
                className="inline-flex items-center rounded-none border border-indigo bg-indigo px-6 py-3 font-mono text-[0.85rem] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:bg-cyan-deep"
              >
                Sign in
              </a>
              <a
                href="https://quantakrypto.com/mcp"
                className="inline-flex items-center rounded-none border border-ink px-6 py-3 font-mono text-[0.85rem] font-medium text-ink transition-all duration-200 hover:-translate-y-px hover:bg-ink hover:text-paper"
              >
                Connection guide
              </a>
            </div>
          </>
        )}

        <p className="mt-10 font-mono text-[0.72rem] uppercase tracking-[0.16em] text-faint">
          <a className="underline" href="https://github.com/quantakrypto/mcp-gateway">Open source</a>
          {" · "}
          <a className="underline" href="https://quantakrypto.com/privacy">Privacy policy</a>
        </p>
      </div>
    </main>
  );
}
