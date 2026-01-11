
export interface Question {
  a: number;
  b: number;
  answer: number;
  id: string;
}

export interface ErrorRecord {
  a: number;
  b: number;
  expected: number;
  given: string;
}

export enum GameStatus {
  START = 'START',
  PLAYING = 'PLAYING',
  CORRECTING = 'CORRECTING',
  PAUSE = 'PAUSE',
  FINISHED = 'FINISHED'
}

export interface GameState {
  questions: Question[];
  currentIndex: number;
  score: number;
  timeEarned: number; // en secondes gagnées
  initialConsoleTime: number; // secondes
  maxConsoleTime: number; // secondes
  errors: ErrorRecord[];
  status: GameStatus;
  streak: number; // série de bonnes réponses
  errorStreak: number; // série de mauvaises réponses
}
