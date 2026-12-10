import type { DemoScenario } from './types';

/**
 * The scripted examples the hero plays, one per legitimate use case
 * (RULES.md: sales and support copiloting, note-taking). People, companies and
 * figures are invented for illustration.
 */
export const DEMO_SCENARIOS: readonly DemoScenario[] = [
  {
    id: 'sales',
    label: 'Sales call',
    meetingTitle: 'Renewal call · Northwind Logistics',
    participants: [
      { name: 'Maya Chen', initials: 'MC', tone: 'amber' },
      { name: 'You', initials: 'You', tone: 'violet', isYou: true },
    ],
    transcript: [
      {
        speaker: 'them',
        name: 'Maya',
        text: 'The price went up 20% this year. I’m not sure we can justify it.',
      },
      { speaker: 'you', name: 'You', text: 'That’s fair. What would make it worth it for your team?' },
      { speaker: 'them', name: 'Maya', text: 'Fewer hours lost to manual reporting, mostly.' },
    ],
    suggestion: {
      heading: 'Suggested reply',
      text: 'Use her own numbers: automated reports saved her team about 12 hours a week last quarter. Offer the annual plan to keep last year’s price.',
      source: 'Q3 account review.pdf',
    },
  },
  {
    id: 'support',
    label: 'Support',
    meetingTitle: 'Support call · Ticket 4821',
    participants: [
      { name: 'Daniel Ortiz', initials: 'DO', tone: 'teal' },
      { name: 'You', initials: 'You', tone: 'violet', isYou: true },
    ],
    transcript: [
      {
        speaker: 'them',
        name: 'Daniel',
        text: 'Since the update, the export button just spins and nothing downloads.',
      },
      { speaker: 'you', name: 'You', text: 'Sorry about that. Which browser are you on?' },
      { speaker: 'them', name: 'Daniel', text: 'Safari, on a Mac.' },
    ],
    suggestion: {
      heading: 'Suggested answer',
      text: 'Known issue in version 4.2 on Safari. Ask him to export from the desktop app for now. The fix ships on Friday.',
      source: 'Help centre · Export problems',
    },
  },
  {
    id: 'meeting',
    label: 'Team meeting',
    meetingTitle: 'Weekly product sync',
    participants: [
      { name: 'Priya Nair', initials: 'PN', tone: 'rose' },
      { name: 'Tom Walsh', initials: 'TW', tone: 'teal' },
      { name: 'You', initials: 'You', tone: 'violet', isYou: true },
    ],
    transcript: [
      {
        speaker: 'them',
        name: 'Priya',
        text: 'So the launch moves to the 14th, and Tom owns the release notes.',
      },
      { speaker: 'them', name: 'Tom', text: 'I need the final screenshots from design by Tuesday.' },
      { speaker: 'you', name: 'You', text: 'I can chase those today.' },
    ],
    suggestion: {
      heading: 'Notes so far',
      text: 'Decision: launch moves to the 14th. Tom writes the release notes. You get the final screenshots from design by Tuesday.',
      source: 'this call’s transcript',
    },
  },
];
