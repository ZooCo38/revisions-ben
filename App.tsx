
import React, { useState, useEffect, useRef } from 'react';
import { GameStatus, GameState, Question, ErrorRecord } from './types';
import NumericKeypad from './components/NumericKeypad';
import { generateVictoryMessage } from './services/geminiService';
import { Trophy, Clock, Zap, Star, AlertCircle, RefreshCw, Gamepad2, ArrowRight, Mail, CheckCircle2, Ghost } from 'lucide-react';

const INITIAL_TIME = 3600; // 1 heure
const MAX_TIME = 7200; // 2 heures
const PENALTY_SECONDS = 60; // 1 minute de malus

const SOUNDS = {
  megaSuccess: 'https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3',
  success: 'https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3',
  fart: 'https://assets.mixkit.co/active_storage/sfx/2857/2857-preview.mp3', // Prout !
  penalty: 'https://assets.mixkit.co/active_storage/sfx/951/951-preview.mp3',
};

const App: React.FC = () => {
  const [state, setState] = useState<GameState>({
    questions: [],
    currentIndex: 0,
    score: 0,
    timeEarned: 0,
    initialConsoleTime: INITIAL_TIME,
    maxConsoleTime: MAX_TIME,
    errors: [],
    status: GameStatus.START,
    streak: 0,
    errorStreak: 0,
  });

  const [inputValue, setInputValue] = useState('');
  const [pauseTimer, setPauseTimer] = useState(20);
  const [correctionTimer, setCorrectionTimer] = useState(5);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong' | null; message: string }>({ type: null, message: '' });
  const [aiMessage, setAiMessage] = useState('');
  const [startTime, setStartTime] = useState<number>(0);
  const [isDeducting, setIsDeducting] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const playSound = (soundUrl: string) => {
    const audio = new Audio(soundUrl);
    audio.play().catch(e => console.log('Audio disabled by browser', e));
  };

  const startGame = () => {
    const q: Question[] = [];
    for (let a = 1; a <= 8; a++) {
      for (let b = 1; b <= 10; b++) {
        q.push({ a, b, answer: a * b, id: `${a}-${b}` });
      }
    }
    const shuffled = q.sort(() => Math.random() - 0.5);
    setState({
      questions: shuffled,
      currentIndex: 0,
      score: 0,
      timeEarned: 0,
      initialConsoleTime: INITIAL_TIME,
      maxConsoleTime: MAX_TIME,
      errors: [],
      status: GameStatus.PLAYING,
      streak: 0,
      errorStreak: 0,
    });
    setStartTime(Date.now());
  };

  const currentQuestion = state.questions[state.currentIndex];

  const handleInput = (val: string) => {
    if (state.status !== GameStatus.PLAYING) return;
    if (inputValue.length < 3) setInputValue(prev => prev + val);
  };

  const checkAnswer = () => {
    if (!inputValue || state.status !== GameStatus.PLAYING) return;

    const isCorrect = parseInt(inputValue) === currentQuestion.answer;
    const timeTaken = (Date.now() - startTime) / 1000;
    
    if (isCorrect) {
      // Sons et récompenses
      if (timeTaken < 1.5) {
        playSound(SOUNDS.megaSuccess);
      } else {
        playSound(SOUNDS.success);
      }

      let reward = 30;
      if (timeTaken < 3) reward += 10;
      if (timeTaken < 1.5) reward += 5;

      const messages = ["Génial !", "T'es un chef !", "Boom !", "Super vitesse !", "Incroyable !", "Trop fort !"];
      setFeedback({ type: 'correct', message: messages[Math.floor(Math.random() * messages.length)] });
      
      const newTotalEarned = state.timeEarned + reward;
      const allowedEarned = Math.min(newTotalEarned, MAX_TIME - INITIAL_TIME);

      setState(prev => ({
        ...prev,
        score: prev.score + 1,
        timeEarned: allowedEarned,
        streak: prev.streak + 1,
        errorStreak: 0, // Reset de la série d'erreurs
      }));

      timerRef.current = setTimeout(() => moveToNext(), 1000);
    } else {
      // Gestion de l'erreur
      playSound(SOUNDS.fart);
      const newErrorStreak = state.errorStreak + 1;
      let newTimeEarned = state.timeEarned;

      // Malus si 3 erreurs ou plus
      if (newErrorStreak >= 3) {
        playSound(SOUNDS.penalty);
        newTimeEarned = Math.max(0, state.timeEarned - PENALTY_SECONDS);
        setIsDeducting(true);
        setTimeout(() => setIsDeducting(false), 2000);
      }

      setFeedback({ type: 'wrong', message: newErrorStreak >= 3 ? "MALUS -1 MIN ! 💨" : "Oups ! 💨" });
      const error: ErrorRecord = {
        a: currentQuestion.a,
        b: currentQuestion.b,
        expected: currentQuestion.answer,
        given: inputValue
      };

      setState(prev => ({
        ...prev,
        errors: [...prev.errors, error],
        streak: 0,
        errorStreak: newErrorStreak,
        timeEarned: newTimeEarned,
        status: GameStatus.CORRECTING
      }));
      setCorrectionTimer(5);
    }
  };

  const moveToNext = () => {
    setFeedback({ type: null, message: '' });
    setInputValue('');
    setStartTime(Date.now());
    
    const nextIndex = state.currentIndex + 1;
    if (nextIndex >= state.questions.length) {
      finishGame();
    } else if (nextIndex % 10 === 0) {
      setState(prev => ({ ...prev, currentIndex: nextIndex, status: GameStatus.PAUSE }));
      setPauseTimer(20);
    } else {
      setState(prev => ({ ...prev, currentIndex: nextIndex, status: GameStatus.PLAYING }));
    }
  };

  const finishGame = async () => {
    setState(prev => ({ ...prev, status: GameStatus.FINISHED }));
    const msg = await generateVictoryMessage(state.score, state.questions.length, state.timeEarned, state.errors);
    setAiMessage(msg);
  };

  const sendEmail = () => {
    const totalMinutes = Math.floor((state.initialConsoleTime + state.timeEarned) / 60);
    const earnedMinutes = Math.floor(state.timeEarned / 60);
    const subject = encodeURIComponent(`Bilan Multiplication : ${state.score}/${state.questions.length}`);
    const body = encodeURIComponent(
      `Salut Papa et Maman !\n\n` +
      `Je viens de finir mon entraînement de multiplications.\n` +
      `- Score : ${state.score} / ${state.questions.length}\n` +
      `- Temps gagné : ${earnedMinutes} minutes et ${state.timeEarned % 60} secondes.\n` +
      `- Temps total de console autorisé : ${totalMinutes} minutes.\n\n` +
      `Mes erreurs à retravailler : \n${state.errors.map(e => `${e.a} x ${e.b} (j'ai dit ${e.given} au lieu de ${e.expected})`).join('\n')}\n\n` +
      `À bientôt !`
    );
    window.location.href = `mailto:romain.jouas@gmail.com,severine198@free.fr?subject=${subject}&body=${body}`;
  };

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (state.status === GameStatus.PAUSE && pauseTimer > 0) {
      interval = setInterval(() => setPauseTimer(t => t - 1), 1000);
    } else if (pauseTimer === 0 && state.status === GameStatus.PAUSE) {
      moveToNext();
    }
    return () => clearInterval(interval);
  }, [state.status, pauseTimer]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (state.status === GameStatus.CORRECTING && correctionTimer > 0) {
      interval = setInterval(() => setCorrectionTimer(t => t - 1), 1000);
    } else if (correctionTimer === 0 && state.status === GameStatus.CORRECTING) {
      moveToNext();
    }
    return () => clearInterval(interval);
  }, [state.status, correctionTimer]);

  const totalConsoleSeconds = state.initialConsoleTime + state.timeEarned;
  const totalMinutes = Math.floor(totalConsoleSeconds / 60);

  const renderStart = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center">
      <div className="bg-white p-12 rounded-[3rem] shadow-2xl border-8 border-yellow-300 max-w-lg animate-bounce-slow">
        <h1 className="text-5xl font-game text-sky-600 mb-4">SUPER MULTIPLIER</h1>
        <div className="flex justify-center mb-6">
            <div className="bg-yellow-400 p-4 rounded-full">
                <Gamepad2 size={64} className="text-white" />
            </div>
        </div>
        <p className="text-xl text-gray-600 mb-4 font-bold">Départ : 1h 🎮</p>
        <p className="text-lg text-sky-500 mb-8 font-medium italic">Attention aux enchaînements d'erreurs !</p>
        <button 
          onClick={startGame}
          className="bg-green-500 hover:bg-green-600 text-white font-game text-3xl px-12 py-6 rounded-2xl shadow-[0_8px_0_rgb(22,163,74)] active:shadow-none active:translate-y-2 transition-all w-full"
        >
          C'EST PARTI !
        </button>
      </div>
    </div>
  );

  const renderPlaying = () => (
    <div className="flex flex-col items-center min-h-screen p-4">
      <div className={`w-full max-w-2xl bg-white/90 backdrop-blur rounded-3xl p-6 shadow-xl mb-6 border-b-4 transition-all ${isDeducting ? 'bg-red-200 border-red-500 animate-pulse' : 'border-sky-100'}`}>
        <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
                <Trophy className="text-yellow-500" />
                <span className="font-game text-2xl text-sky-700">{state.score}</span>
            </div>
            <div className={`flex items-center gap-2 px-4 py-1 rounded-full border-2 transition-colors ${isDeducting ? 'bg-red-500 border-red-700 text-white' : 'bg-orange-100 border-orange-200 text-orange-700'}`}>
                <Clock />
                <span className="font-game text-xl">CONSOLE : {totalMinutes} min</span>
            </div>
        </div>
        <div className="relative w-full h-6 bg-gray-200 rounded-full overflow-hidden shadow-inner">
            <div 
              className="absolute top-0 left-0 h-full bg-gradient-to-r from-orange-400 to-red-500 transition-all duration-1000"
              style={{ width: `${(totalConsoleSeconds / MAX_TIME) * 100}%` }}
            />
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-2xl">
        <div className={`relative bg-white p-12 rounded-[3rem] shadow-2xl border-8 mb-8 transition-all duration-300 ${
          feedback.type === 'correct' ? 'border-green-400 bg-green-50 scale-105' : 
          feedback.type === 'wrong' ? 'border-red-400 bg-red-50' : 'border-sky-300'
        }`}>
            {feedback.message && (
                <div className={`absolute -top-12 left-1/2 -translate-x-1/2 font-game text-4xl whitespace-nowrap animate-bounce ${
                    feedback.type === 'correct' ? 'text-green-500' : 'text-red-500'
                }`}>
                    {feedback.message}
                </div>
            )}
            {state.errorStreak >= 2 && (
                <div className="absolute -left-8 top-1/2 -translate-y-1/2 flex flex-col items-center animate-bounce text-red-500">
                    <Ghost size={48} />
                    <span className="font-game text-sm uppercase">Alerte Prout !</span>
                </div>
            )}
          <div className="flex items-center justify-center gap-6 font-game text-7xl text-sky-800">
            <span>{currentQuestion.a}</span>
            <span className="text-sky-400">×</span>
            <span>{currentQuestion.b}</span>
            <span className="text-sky-400">=</span>
            <div className="min-w-[120px] h-20 border-b-8 border-sky-200 flex items-center justify-center text-orange-500">
              {inputValue || "?"}
            </div>
          </div>
        </div>
        <NumericKeypad onInput={handleInput} onDelete={() => setInputValue(prev => prev.slice(0, -1))} onSubmit={checkAnswer} />
      </div>
      <div className="mt-6 text-sky-400 font-bold">Question {state.currentIndex + 1} / {state.questions.length}</div>
    </div>
  );

  const renderCorrecting = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center bg-red-50">
      <div className="bg-white p-12 rounded-[3rem] shadow-2xl border-8 border-red-400 max-w-lg w-full">
        <h2 className="text-4xl font-game text-red-500 mb-8 uppercase tracking-widest">RETENTION ! 🧠</h2>
        <div className="flex flex-col gap-4 mb-8">
            <p className="text-2xl text-gray-400">La bonne réponse est :</p>
            <div className="font-game text-8xl text-sky-700 bg-sky-50 py-8 rounded-3xl border-4 border-dashed border-sky-200">
                {currentQuestion.a} x {currentQuestion.b} = <span className="text-green-500">{currentQuestion.answer}</span>
            </div>
        </div>
        <div className="w-full bg-gray-100 h-6 rounded-full overflow-hidden mb-4 border-2 border-white shadow-inner">
            <div className="h-full bg-red-400 transition-all duration-1000" style={{ width: `${(correctionTimer / 5) * 100}%` }} />
        </div>
        <p className="text-gray-400 font-bold">Mémorise bien ce résultat avant de repartir...</p>
      </div>
    </div>
  );

  const renderPause = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center">
      <div className="bg-white p-12 rounded-[3rem] shadow-2xl border-8 border-sky-400 max-w-lg w-full">
        <h2 className="text-4xl font-game text-sky-600 mb-6">PAUSE RÉCAP' ! 🥤</h2>
        <div className="grid grid-cols-2 gap-4 mb-8">
            <div className="bg-sky-50 p-6 rounded-2xl border-2 border-sky-100">
                <CheckCircle2 className="mx-auto text-green-500 mb-2" size={32} />
                <p className="text-sm text-gray-500 font-bold">Score</p>
                <p className="font-game text-3xl text-sky-700">{state.score}</p>
            </div>
            <div className="bg-orange-50 p-6 rounded-2xl border-2 border-orange-100">
                <Clock className="mx-auto text-orange-500 mb-2" size={32} />
                <p className="text-sm text-gray-500 font-bold">Temps Total</p>
                <p className="font-game text-3xl text-orange-700">{totalMinutes}m</p>
            </div>
        </div>
        <div className="mb-8">
            <div className="relative w-32 h-32 mx-auto">
                <svg className="w-full h-full transform -rotate-90">
                    <circle cx="64" cy="64" r="58" className="stroke-gray-100" strokeWidth="10" fill="transparent" />
                    <circle cx="64" cy="64" r="58" className="stroke-sky-400 transition-all duration-1000" strokeWidth="10" fill="transparent" strokeDasharray={364} strokeDashoffset={364 * (1 - pauseTimer / 20)} />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center font-game text-4xl text-sky-600">{pauseTimer}</div>
            </div>
        </div>
        <button onClick={() => moveToNext()} className="bg-sky-500 hover:bg-sky-600 text-white font-game text-2xl py-6 rounded-2xl shadow-lg w-full transition-transform active:scale-95 flex items-center justify-center gap-3">REPRENDRE <ArrowRight /></button>
      </div>
    </div>
  );

  const renderFinished = () => (
    <div className="flex flex-col items-center min-h-screen p-6 bg-gradient-to-b from-sky-50 to-white overflow-y-auto">
      <div className="w-full max-w-2xl bg-white p-8 md:p-12 rounded-[3rem] shadow-2xl border-8 border-yellow-400 my-8">
        <div className="text-center mb-10">
            <Trophy size={100} className="mx-auto text-yellow-500 animate-bounce mb-4" />
            <h1 className="text-6xl font-game text-sky-600 mb-2 tracking-tighter">BRAVO !</h1>
        </div>

        <div className="bg-gradient-to-br from-orange-400 to-red-500 rounded-3xl p-8 mb-8 text-center text-white shadow-xl">
            <h3 className="font-game text-xl mb-2 opacity-90 uppercase tracking-widest">Temps de console total</h3>
            <div className="text-8xl font-game mb-2 drop-shadow-lg">{totalMinutes}<span className="text-3xl">MIN</span></div>
            <p className="font-bold text-lg bg-white/20 rounded-full py-2 px-6 inline-block">
                Tu as gagné {Math.floor(state.timeEarned / 60)}m {state.timeEarned % 60}s !
            </p>
        </div>

        {aiMessage && (
            <div className="bg-yellow-50 border-4 border-yellow-200 rounded-[2rem] p-8 mb-8 relative">
                <p className="text-xl text-yellow-900 leading-relaxed font-medium italic">"{aiMessage}"</p>
            </div>
        )}

        <div className="grid grid-cols-2 gap-6 mb-12">
            <div className="bg-green-50 p-6 rounded-3xl border-4 border-green-100 text-center">
                <span className="text-green-600 font-game uppercase">Précision</span>
                <p className="text-5xl font-game text-green-700">{Math.round((state.score / state.questions.length) * 100)}%</p>
            </div>
             <div className="bg-blue-50 p-6 rounded-3xl border-4 border-blue-100 text-center">
                <span className="text-blue-600 font-game uppercase">Score</span>
                <p className="text-5xl font-game text-blue-700">{state.score}/{state.questions.length}</p>
            </div>
        </div>

        <div className="flex flex-col gap-4 mb-12">
            <button onClick={sendEmail} className="bg-indigo-500 hover:bg-indigo-600 text-white font-game text-2xl py-6 rounded-2xl shadow-[0_8px_0_rgb(67,56,202)] active:shadow-none active:translate-y-2 transition-all flex items-center justify-center gap-4">
                <Mail size={32} /> ENVOYER LE BILAN
            </button>
            <button onClick={() => setState(prev => ({...prev, status: GameStatus.START}))} className="bg-sky-500 hover:bg-sky-600 text-white font-game text-xl py-5 rounded-2xl shadow-lg flex items-center justify-center gap-3 transition-all active:scale-95">
                <RefreshCw /> RECOMMENCER
            </button>
        </div>

        {state.errors.length > 0 ? (
            <div className="mt-8 border-t-4 border-dashed border-gray-100 pt-8">
                <h3 className="font-game text-3xl text-red-500 mb-6 flex items-center justify-center gap-3">
                    <AlertCircle size={36} /> TES CARTES À REVOIR
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {state.errors.map((err, i) => (
                        <div key={i} className="bg-white p-6 rounded-3xl border-4 border-red-50 shadow-sm flex flex-col items-center">
                            <div className="text-3xl font-game text-sky-800 mb-2">{err.a} × {err.b}</div>
                            <div className="flex justify-between w-full items-center">
                                <div className="text-center flex-1">
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block">Toi</span>
                                    <span className="text-2xl font-game text-red-400">{err.given}</span>
                                </div>
                                <ArrowRight className="text-gray-200" />
                                <div className="text-center flex-1">
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block">Vrai</span>
                                    <span className="text-2xl font-game text-green-500">{err.expected}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        ) : (
            <div className="bg-green-50 p-10 rounded-[3rem] border-4 border-dashed border-green-200 text-center">
                <CheckCircle2 size={64} className="mx-auto text-green-500 mb-4" />
                <h3 className="font-game text-3xl text-green-600 mb-2">ZÉRO ERREUR !</h3>
            </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {state.status === GameStatus.START && renderStart()}
      {state.status === GameStatus.PLAYING && renderPlaying()}
      {state.status === GameStatus.CORRECTING && renderCorrecting()}
      {state.status === GameStatus.PAUSE && renderPause()}
      {state.status === GameStatus.FINISHED && renderFinished()}
    </div>
  );
};

export default App;
