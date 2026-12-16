import React from 'react';

interface FormattedTextProps {
  text: string;
}

/**
 * Safely renders inline <u>...</u> markup as React <u> elements without HTML injection.
 */
export const FormattedText: React.FC<FormattedTextProps> = ({ text }) => {
  if (!text.includes('<u>')) {
    return <>{text}</>;
  }

  const parts = text.split(/(<u>[\s\S]*?<\/u>)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('<u>') && part.endsWith('</u>')) {
          return (
            <u key={idx} className="underline decoration-2 underline-offset-4">
              {part.slice(3, -4)}
            </u>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};
