// Mirrors the web admission schedule. The backend accepts the final monthly fee.
type Fee = {
  tuition: number;
  admission: number;
  term: number;
  total: number;
};

export const classFeeStructure: Record<string, Fee> = {
  'Play Group': { tuition: 15500, admission: 1200, term: 1000, total: 19100 },
  Nursery: { tuition: 16300, admission: 1200, term: 1000, total: 19900 },
  '1st': { tuition: 17130, admission: 1200, term: 1000, total: 22080 },
  '2nd': { tuition: 17710, admission: 1200, term: 1000, total: 22660 },
  '3rd': { tuition: 18550, admission: 1200, term: 1000, total: 23700 },
  '4th': { tuition: 18630, admission: 1200, term: 1100, total: 24330 },
  '5th': { tuition: 19190, admission: 1200, term: 1200, total: 25190 },
  '6th': { tuition: 19550, admission: 1200, term: 1300, total: 25650 },
  '7th': { tuition: 20500, admission: 1200, term: 1500, total: 26800 },
  '8th': { tuition: 21420, admission: 1200, term: 1700, total: 28120 },
  '9th': { tuition: 22700, admission: 1200, term: 1800, total: 29500 },
  '10th': { tuition: 23820, admission: 1200, term: 2000, total: 30820 },
}

export function tuitionFor(grade: string, kinship: boolean) {
  const fee = classFeeStructure[grade];
  if (!fee) return null;
  const discount = kinship ? Math.round(fee.tuition * 0.1) : 0;
  return { ...fee, discount, monthlyFee: fee.tuition - discount };
}
