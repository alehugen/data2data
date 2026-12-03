import { sum } from '@/domain/shared'

export interface ShareSegment {
  label: string
  value: number
  color: string
}

export function summarizeShares(segments: readonly ShareSegment[]) {
  const total = sum(segments.map((segment) => segment.value))
  return {
    total,
    proportional: total > 0 && segments.every((segment) => segment.value >= 0),
    share: (value: number) => (total ? value / total : 0),
  }
}
