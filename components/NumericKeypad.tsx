
import React from 'react';
import { Delete, Check } from 'lucide-react';

interface KeypadProps {
  onInput: (value: string) => void;
  onDelete: () => void;
  onSubmit: () => void;
}

const NumericKeypad: React.FC<KeypadProps> = ({ onInput, onDelete, onSubmit }) => {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

  return (
    <div className="grid grid-cols-3 gap-3 w-full max-w-sm mx-auto p-4 bg-white/50 backdrop-blur-sm rounded-3xl shadow-xl border-4 border-white">
      {keys.map((key) => (
        <button
          key={key}
          onClick={() => onInput(key)}
          className="h-20 text-3xl font-game bg-white hover:bg-yellow-100 active:scale-95 transition-all rounded-2xl shadow-md border-b-4 border-gray-200 text-sky-600 flex items-center justify-center"
        >
          {key}
        </button>
      ))}
      <button
        onClick={onDelete}
        className="h-20 bg-red-100 hover:bg-red-200 active:scale-95 transition-all rounded-2xl shadow-md border-b-4 border-red-300 text-red-600 flex items-center justify-center"
      >
        <Delete size={32} />
      </button>
      <button
        onClick={onSubmit}
        className="h-20 bg-green-400 hover:bg-green-500 active:scale-95 transition-all rounded-2xl shadow-md border-b-4 border-green-600 text-white flex items-center justify-center col-span-2"
      >
        <span className="mr-2 font-game text-xl">VALIDER</span>
        <Check size={28} />
      </button>
    </div>
  );
};

export default NumericKeypad;
