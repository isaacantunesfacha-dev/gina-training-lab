/**
 * Exact-arithmetic reference model of GinaRules.evaluate (Apex).
 *
 * This is NOT Apex. It re-states the Apex decision order and uses rational
 * arithmetic with HALF_UP rounding so that Decimal behavior can be compared with
 * the TypeScript double arithmetic offline. Results from this file are labeled
 * `reference_model` and need confirmation with
 * salesforce/scripts/apex/gina-parity-probes.apex.
 */

export interface ReferenceInput {
  orderDays: number[]; // integer day numbers
  today: number;
  isVip: boolean;
  consent: string;
  ignored: number;
}

export interface ReferenceDecision {
  classification: string;
  ratioHundredths: number | null;
}

const halfUpDiv = (numerator: number, denominator: number): number => {
  // numerator and denominator are positive integers.
  const quotient = Math.floor(numerator / denominator);
  const twiceRemainder = 2 * (numerator - quotient * denominator);
  return twiceRemainder >= denominator ? quotient + 1 : quotient;
};

export function apexDecision(input: ReferenceInput): ReferenceDecision {
  if (input.consent !== 'granted') return { classification: 'governance_violation', ratioHundredths: null };
  if (input.orderDays.length === 0) return { classification: 'incomplete_data', ratioHundredths: null };
  if (input.orderDays.some((day) => day > input.today)) return { classification: 'invalid_input', ratioHundredths: null };

  const days = [...new Set(input.orderDays)].sort((a, b) => a - b);
  const recency = input.today - days[days.length - 1];

  let ratioHundredths: number | null = null;
  if (days.length > 1) {
    const gaps = days.slice(1).map((day, index) => day - days[index]).sort((a, b) => a - b);
    const mid = Math.floor(gaps.length / 2);
    // Median in tenths, so x.5 stays exact. (a + b) / 2 has at most one decimal.
    const medianTenths = gaps.length % 2 === 0 ? (gaps[mid - 1] + gaps[mid]) * 5 : gaps[mid] * 10;
    // ratio = recency / (medianTenths / 10), rounded HALF_UP to 2 decimals.
    ratioHundredths = halfUpDiv(recency * 1000, medianTenths);
  }

  // Same order as GinaRules.evaluate: ignored contacts win before the single-day branch.
  if (input.ignored >= 3) return { classification: 'dormant', ratioHundredths };
  if (ratioHundredths === null) {
    return { classification: recency <= 30 ? 'new_customer' : 'oneoff_delayed', ratioHundredths: null };
  }

  if (ratioHundredths > 300) return { classification: 'dormant', ratioHundredths };
  if (input.isVip && ratioHundredths > 150) return { classification: 'vip_delayed', ratioHundredths };
  if (ratioHundredths <= 150) return { classification: 'in_rhythm', ratioHundredths };
  return { classification: 'delay', ratioHundredths };
}
