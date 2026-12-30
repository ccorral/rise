import type { Metadata } from 'next';
import Link from 'next/link';
import { PageSlide } from '@/components/drills/PageSlide';
import { FeedbackLink } from '@/components/drills/Feedback';
import { TALLY_FORM_ID } from '@/lib/feedback';
import { analyticsOn } from '@/lib/analytics';

export const metadata: Metadata = { title: 'About & sources · RoastDojo' };

// The home screen's ink and green-bean ground (INK and beanColor(295) in chart.tsx, a client module).
const INK = '#231c10';
const GROUND = 'rgb(244 236 220)';
const A = 'underline decoration-2 underline-offset-2';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t-[3px] pt-4" style={{ borderColor: INK }}>
      <h2 className="text-xl font-semibold leading-tight">{title}</h2>
      <div className="mt-2 space-y-3 text-lg leading-snug">{children}</div>
    </section>
  );
}

export default function About() {
  return (
    <PageSlide>
      <main className="min-h-dvh" style={{ color: INK, backgroundColor: GROUND }}>
        <div className="mx-auto max-w-xl space-y-8 px-6 pb-16 pt-8 md:pt-12">
          <Link href="/" transitionTypes={['nav-back']} className="inline-block text-lg font-semibold">‹ Drills</Link>
          <h1 className="text-5xl font-semibold leading-none tracking-tight">About & sources</h1>

          <Section title="How the roasts work">
            <p>The curves in RoastDojo come from a small heat model of a drum roaster, written for it and fitted to the 55 real roasts below. It runs right in your browser.</p>
            <p>The model is a simplification. Where a lesson gives its estimate, such as how long heat takes to act or how far the beans run ahead of the probe, it says so. Your roaster will differ.</p>
          </Section>

          <Section title="Roast safely">
            <p>RoastDojo is an educational simulation, not instructions for your roaster. Its timings and temperatures come from one machine and may not suit yours.</p>
            <p>Real roasting involves high heat, smoke and the risk of fire. Follow your roaster’s manual and safety guidance, keep the roast attended, and roast with good ventilation.</p>
          </Section>

          <Section title="Roast data">
            <p>
              J. V. Almeida Teodoro, G. Ximenes Verdan Pontes, L. Moretz-Sohn David Vieira and H. Lopes Galvao,{' '}
              <a className={A} href="https://doi.org/10.5281/zenodo.21383047">“Open Dataset of Coffee Roasting Profiles and Physical Variables”</a>, Zenodo, 2026.
              Licensed under <a className={A} href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
            </p>
            <p>RoastDojo uses the 55 Carmomaq Stratto roasts in it, converted to °F and timed from charge. The figures quoted in the lessons, such as when roasters dropped, are measured from these logs.</p>
          </Section>

          <Section title="Inspiration">
            <p>
              Prof. Steven Abbott’s free <a className={A} href="https://www.stevenabbott.co.uk/practical-mechanical/Coffee-Roasting.php">coffee roasting simulator</a> showed that a simple model can teach a lot about a roast. RoastDojo’s model is its own, but the idea owes a debt to his.
            </p>
          </Section>

          {TALLY_FORM_ID && (
            <Section title="Feedback & ideas">
              <p>RoastDojo is early, and it gets better with your help: what was unclear, what didn’t match your roaster, and what you’d like to learn next.</p>
              <p className="flex flex-wrap gap-x-6 gap-y-2">
                <FeedbackLink kind="feedback" page="about" className={A}>Send feedback</FeedbackLink>
                <FeedbackLink kind="suggestion" page="about" className={A}>Suggest a drill or idea</FeedbackLink>
              </p>
              <p className="text-base opacity-80">Responses go to a form hosted by Tally (tally.so), not to RoastDojo. An email address is optional, and only needed if you’d like a reply.</p>
            </Section>
          )}

          <Section title="Privacy">
            <p>Your progress stays on this device. There are no accounts.</p>
            {analyticsOn && (
              <p>
                To see which drills help and which confuse, RoastDojo counts anonymous events with{' '}
                <a className={A} href="https://posthog.com">PostHog</a>: drills opened, finished and passed, and the 👍 or 👎 after each one.
                No cookies, nothing stored in your browser, and no names or emails. Each visit counts as a new, anonymous visitor.
              </p>
            )}
          </Section>

          <Section title="Further reading">
            <p>RoastDojo covers reading and steering a roast. For the craft around it, from green coffee to tasting, roasters often recommend Scott Rao’s <i>The Coffee Roaster’s Companion</i>.</p>
            <p className="text-base opacity-80">RoastDojo isn’t connected to or endorsed by anyone named on this page.</p>
          </Section>
        </div>
      </main>
    </PageSlide>
  );
}
