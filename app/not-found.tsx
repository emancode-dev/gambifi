import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
      <h1 className="title-outline font-pixel text-4xl">This path leads nowhere</h1>
      <p>That page doesn&apos;t exist. Let&apos;s head back.</p>
      <Link href="/hub" className="pixel-btn pixel-btn-primary">
        World map
      </Link>
    </main>
  );
}
