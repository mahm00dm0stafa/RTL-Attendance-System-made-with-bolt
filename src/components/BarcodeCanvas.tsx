import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import type { Student } from '../lib/types';

export function BarcodeCanvas({ value, height = 60 }: { value: string; height?: number }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (ref.current) {
      try {
        JsBarcode(ref.current, value, {
          format: 'CODE128',
          width: 2,
          height,
          displayValue: false,
          margin: 4,
          lineColor: '#17342a',
          background: '#ffffff',
        });
      } catch {
        // invalid value for the format; leave canvas empty
      }
    }
  }, [value, height]);

  return <svg ref={ref} />;
}
