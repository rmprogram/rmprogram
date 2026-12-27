import { brand } from '@vizora/shared'
import { cx } from './cx.ts'

export function Logo({ withName = false, className }: { withName?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <img src={brand.logo} alt={withName ? '' : brand.name} width={36} height={36} className="size-9 shrink-0" />
      {withName && <span className="text-xl font-bold tracking-[-0.03em]">{brand.name}</span>}
    </span>
  )
}
