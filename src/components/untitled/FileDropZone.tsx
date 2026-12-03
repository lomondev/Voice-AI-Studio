import React, { useRef, useState } from 'react';
import { UploadCloud02 } from '@untitledui/icons';
import { cx } from './cx';

export interface UntitledFileDropZoneProps {
  id: string;
  accept: string;
  title: string;
  subtitle: string;
  hint?: string;
  disabled?: boolean;
  onFileSelected: (file: File) => void;
  className?: string;
}

export const UntitledFileDropZone: React.FC<UntitledFileDropZoneProps> = ({
  id,
  accept,
  title,
  subtitle,
  hint,
  disabled = false,
  onFileSelected,
  className,
}) => {
  const [isDragActive, setIsDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (disabled) return;
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      onFileSelected(droppedFile);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    // Reset input value so re-selecting the same file always triggers onChange
    e.target.value = '';
  };

  return (
    <div
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cx(
        'rounded-xl border border-dashed transition-colors p-6 text-center',
        isDragActive
          ? 'border-amber-400 bg-amber-500/10'
          : 'border-[#293753] bg-[#0b0f17] hover:border-amber-500/60 hover:bg-[#0f1522]',
        disabled && 'opacity-50 pointer-events-none',
        className
      )}
    >
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={handleInputChange}
        className="sr-only"
      />
      <label
        htmlFor={id}
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className="flex flex-col items-center justify-center gap-2 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0f17] p-1"
      >
        <div className="size-10 rounded-lg bg-[#141c2d] ring-1 ring-inset ring-[#263450] flex items-center justify-center text-amber-400">
          <UploadCloud02 className="size-5" aria-hidden="true" />
        </div>
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-100">{title}</div>
          <p className="text-xs text-slate-400">{subtitle}</p>
          {hint && <p className="text-[11px] text-slate-500 font-mono tabular-nums pt-0.5">{hint}</p>}
        </div>
      </label>
    </div>
  );
};
