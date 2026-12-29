export const SAMPLE_SIZE = 100_000
export const sampleSegments = ['标准', '进阶', '企业'] as const
const regions = ['华东', '华南', '华北', '西南', '华中', '西北'] as const

export const sampleCents = new Uint32Array(SAMPLE_SIZE)
export const sampleRows = Array.from({ length: SAMPLE_SIZE }, (_, index) => {
  const sequence = index + 1
  const cents = 2_500 + ((sequence * 7_919 + 2_029) % 478_900)
  sampleCents[index] = cents
  return {
    id: `LAB-${String(sequence).padStart(6, '0')}`,
    name: `交易样本 ${sequence}`,
    segment: sampleSegments[(sequence + Math.floor(sequence / 17)) % sampleSegments.length]!,
    region: regions[(sequence + Math.floor(sequence / 29)) % regions.length]!,
    cents,
  }
})
