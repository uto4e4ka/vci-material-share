import React from 'react';

interface PagePlaceholderProps {
  title: string;
  description?: string;
}

export const PagePlaceholder: React.FC<PagePlaceholderProps> = ({ 
  title, 
  description = 'Этот раздел находится в разработке.' 
}) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
      <div className="w-16 h-16 mb-4 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 text-2xl font-bold">
        🛠️
      </div>
      <h1 className="text-2xl font-bold text-gray-800 mb-2">{title}</h1>
      <p className="text-gray-500 max-w-md">{description}</p>
    </div>
  );
};