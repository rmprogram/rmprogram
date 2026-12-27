import { brand } from '@vizora/shared'
import { cx } from './cx.ts'

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex', className)}>
      <img src={brand.logo} alt={brand.name} width={36} height={36} className="size-9 shrink-0" />
    </span>
  )
}
