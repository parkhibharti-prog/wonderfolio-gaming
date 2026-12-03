export type Category = 'sequence' | 'quickmath' | 'symbols' | 'whoswho' | 'minigrid';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface ChoicePuzzle {
  id: string;
  category: Exclude<Category, 'minigrid'>;
  kind: 'choice';
  question: string;
  /** optional extra lines shown under the question (clues, equations) */
  lines?: string[];
  choices: string[];
  answer: string;
  hint: string;
  explanation: string;
  difficulty: Difficulty;
  estSeconds: number;
  tags: string[];
  validation: 'passed' | 'review';
}

export interface GridPuzzle {
  id: string;
  category: 'minigrid';
  kind: 'grid';
  question: string;
  size: 4 | 6;
  boxRows: number;
  boxCols: number;
  /** 0 = empty */
  givens: number[];
  solution: number[];
  hint: string;
  explanation: string;
  difficulty: Difficulty;
  estSeconds: number;
  tags: string[];
  validation: 'passed' | 'review';
}

export type Puzzle = ChoicePuzzle | GridPuzzle;

export const CATEGORY_INFO: Record<Category, { name: string; blurb: string; icon: string }> = {
  sequence: { name: 'Number Trail', blurb: 'Spot the rule, find the next number.', icon: '➜' },
  quickmath: { name: 'Quick Chain', blurb: 'Follow a chain of operations in your head.', icon: '±' },
  symbols: { name: 'Symbol Scales', blurb: 'Each symbol hides a number. Crack them.', icon: '◆' },
  whoswho: { name: "Who's Who", blurb: 'Use the clues to work out who has what.', icon: '?' },
  minigrid: { name: 'Mini Grid', blurb: 'Fill the grid so no row, column or box repeats.', icon: '▦' },
};

export const CATEGORIES = Object.keys(CATEGORY_INFO) as Category[];
