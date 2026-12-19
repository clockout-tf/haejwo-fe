import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import './file-selection.css';

type Props = Pick<
  ComponentPropsWithoutRef<'input'>,
  'accept' | 'disabled' | 'onChange' | 'required'
> & { file?: File | null; children: ReactNode; className?: string };
export function FileSelection({ file, children, className, ...props }: Props) {
  return (
    <label className={className}>
      {children}
      <span className="file-selection">
        <input type="file" {...props} />
        <span aria-hidden="true" className="file-selection-label">
          파일 선택
        </span>
        <span aria-hidden="true" className="file-selection-name">
          {file?.name ?? '선택된 파일이 없습니다.'}
        </span>
      </span>
    </label>
  );
}
