import Link from "next/link";
import { TopBar } from "@/components/ui/TopBar";

export const metadata = { title: "Support · Main Quest" };

export default function Support() {
  return (
    <>
      <TopBar />
      <main id="main" className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        <h1 className="title-outline font-pixel text-4xl">Support</h1>

        <section className="pixel-panel space-y-2 border-calm p-5">
          <h2 className="text-xl font-bold">If you need help right now</h2>
          <p>
            If you feel unsafe, are at risk of harming yourself or someone else, or need urgent help,{" "}
            <strong>contact your local emergency services now</strong>, or go to your nearest emergency department.
          </p>
          <p>If you can, let someone you trust know how you&apos;re feeling and ask them to stay with you.</p>
        </section>

        <section className="pixel-panel space-y-2 p-5">
          <h2 className="text-xl font-bold">Other kinds of support</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>A doctor or general practitioner can talk through how you&apos;re feeling and options for care.</li>
            <li>A licensed counsellor, psychologist, or therapist can offer professional support.</li>
            <li>A trusted friend, family member, or community leader can help you feel less alone.</li>
          </ul>
        </section>

        <section className="space-y-2 border-l-4 border-line pl-4 text-sm text-muted">
          <p>
            A verified, region-specific directory of helplines will be added here before public launch. Every listing will
            be checked by a qualified reviewer and dated.
          </p>
          <p>Main Quest is a self-guided skill-practice game. It isn&apos;t crisis support, diagnosis, or treatment.</p>
        </section>

        <Link href="/hub" className="pixel-btn">
          Back to the map
        </Link>
      </main>
    </>
  );
}
