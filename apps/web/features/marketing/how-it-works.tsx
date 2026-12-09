import { HOW_STEPS } from './content';

/** Three numbered steps from install to the first suggestion (server component). */
export function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
      <div className="max-w-2xl">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Ready in under a minute</h2>
        <p className="mt-4 text-lg text-white/60">
          There is no meeting bot to invite. AssistMe runs on your own computer, beside the call.
        </p>
      </div>

      <ol className="relative mt-12 grid gap-6 md:grid-cols-3">
        {/* Connector line behind the step numbers on wide screens */}
        <div
          aria-hidden
          className="absolute left-6 right-6 top-6 hidden h-px bg-gradient-to-r from-cue-500/60 via-cue-500/25 to-transparent md:block"
        />
        {HOW_STEPS.map((step, i) => (
          <li key={step.title} className="relative">
            <span className="relative flex h-12 w-12 items-center justify-center rounded-full border border-cue-400/40 bg-ink-900 text-base font-semibold text-cue-200 shadow-[0_0_24px] shadow-cue-600/30">
              {i + 1}
            </span>
            <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/60">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
