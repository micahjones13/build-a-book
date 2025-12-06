import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  gradient?: boolean;
  hover?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  gradient = false,
  hover = true,
}) => {
  const baseClasses = 'rounded-2xl shadow-soft transition-all duration-300 p-6';
  const gradientClasses = gradient ? 'bg-gradient-to-br from-pastel-blue to-pastel-purple' : 'bg-white';
  const hoverClasses = hover ? 'hover:shadow-medium' : '';
  
  const classes = `${baseClasses} ${gradientClasses} ${hoverClasses} ${className}`.trim();

  return (
    <div className={classes}>
      {children}
    </div>
  );
};
