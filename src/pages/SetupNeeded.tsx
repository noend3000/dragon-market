/** Shown until .env.local (or Vercel) holds real Supabase values. */
export function SetupNeeded() {
  return (
    <main className="grid min-h-screen place-items-center bg-navy p-5">
      <div className="grid max-w-xl gap-5 rounded-2xl bg-white p-7">
        <img src="/icons/logo.svg" alt="" className="h-16 w-16" />
        <h1>Connect your Supabase project</h1>
        <p>Dragon Market is running, but it has no database yet.</p>
        <ol className="grid list-decimal gap-2 pl-5">
          <li>Copy <code>.env.example</code> to <code>.env.local</code>.</li>
          <li>Fill in <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>.</li>
          <li>Stop the server and run <code>npm run dev</code> again.</li>
        </ol>
        <p>On Vercel, add both under Environment Variables, then redeploy. README.md has every step.</p>
      </div>
    </main>
  );
}
