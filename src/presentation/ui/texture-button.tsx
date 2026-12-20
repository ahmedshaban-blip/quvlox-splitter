'use client';
/**
 * Primary button in the manner of Cult UI's "Texture Button" (cult-ui.com), rebuilt with
 * cva over the site's own tokens: a soft inner sheen, one slow sweep, and a press state.
 */
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils.ts';

const texture = cva(
  'relative inline-flex shrink-0 items-center justify-center gap-2.5 overflow-hidden whitespace-nowrap rounded-[9px] font-semibold transition-[transform,box-shadow] duration-150 active:translate-y-px disabled:opacity-50',
  {
    variants: {
      tone: {
        petrol: 'bg-petrol text-white shadow-[0_1px_0_rgba(255,255,255,0.18)_inset,0_6px_18px_-8px_rgba(15,76,92,0.65)]',
        jade: 'bg-jade text-[#04211b] shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_6px_18px_-8px_rgba(22,163,127,0.6)]',
        quiet: 'bg-card text-petrol border border-hair',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-11 px-5 text-[13.5px]',
      },
    },
    defaultVariants: { tone: 'petrol', size: 'md' },
  },
);

export function TextureButton({ className, tone, size, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof texture>) {
  return (
    <button
      className={cn(texture({ tone, size }), 'tex-btn', className)}
      data-tone={tone ?? 'petrol'}
      {...rest}
    >
      <span className="tex-sheen" aria-hidden="true" />
      <span className="relative flex items-center gap-2.5">{children}</span>
    </button>
  );
}
