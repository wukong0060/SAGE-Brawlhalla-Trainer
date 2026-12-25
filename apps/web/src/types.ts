export type View = 'today' | 'mygameplay' | 'train' | 'lab' | 'ranked' | 'tracker' | 'review' | 'replays' | 'progress' | 'library' | 'help' | 'settings' | 'about';

/**
 * Navigate to a view. The optional second argument is a drill id when the
 * target is Train, or a Help section id (e.g. 'help-data') when it is Help.
 */
export type Go = (view: View, target?: string | null) => void;
