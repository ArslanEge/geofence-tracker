import type { ActivityEntry } from './types';

// One log line as a sentence, with the subject's name kept apart so the
// page can link it: { before: "Drew a route for", name: "Tractor 1", after: "." }
export interface ActivitySentence {
  before: string;
  name: string | null;
  after: string;
}

export function describeActivity(e: ActivityEntry): ActivitySentence {
  const name = e.subject_name || null;
  switch (e.action) {
    case 'machine_added':
      return { before: 'Added the machine', name, after: '.' };
    case 'machine_updated':
      return { before: 'Changed the machine', name, after: '.' };
    case 'machine_deleted':
      return { before: 'Deleted the machine', name, after: '.' };
    case 'route_set':
      return { before: 'Drew a route for', name, after: '.' };
    case 'simulation_started':
      return { before: 'Started', name, after: '.' };
    case 'simulation_paused':
      return { before: 'Paused', name, after: '.' };
    case 'simulation_stopped':
      return { before: 'Stopped', name, after: '.' };
    case 'field_added':
      return { before: 'Drew the field', name, after: '.' };
    case 'field_deleted':
      return { before: 'Deleted the field', name, after: '.' };
    case 'field_rules_changed':
      return e.detail === 'no rules'
        ? { before: 'Removed the rules of', name, after: '.' }
        : { before: 'Set the rules of', name, after: `: ${e.detail}.` };
    default:
      // An action this version of the page does not know.
      return { before: (e.action as string).replaceAll('_', ' '), name, after: '.' };
  }
}
