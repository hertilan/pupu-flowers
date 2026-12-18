'use client';

import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { RWANDA_DISTRICTS, getSectorsForDistrict } from '@/lib/rwanda-locations';

type Props = {
  district: string;
  sector: string;
  /** Parent should clear sector when district changes */
  onDistrictChange: (district: string) => void;
  onSectorChange: (sector: string) => void;
  className?: string;
};

const selectClassName = cn(
  'flex h-10 w-full appearance-none rounded-md border border-input bg-background py-2 pl-3 pr-9 text-sm',
  'ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
  'disabled:cursor-not-allowed disabled:opacity-50',
);

/**
 * Cascading Rwanda district → sector fields.
 * Native selects so they work reliably inside Dialogs (Radix Select can stay disabled / unusable).
 */
export function DistrictSectorFields({
  district,
  sector,
  onDistrictChange,
  onSectorChange,
  className,
}: Props) {
  const uid = useId();
  const sectors = getSectorsForDistrict(district);
  const sectorValue = sector && sectors.includes(sector) ? sector : '';

  return (
    <div className={className ?? 'grid gap-4 sm:grid-cols-2'}>
      <div className="space-y-2">
        <Label htmlFor={`${uid}-district`}>District</Label>
        <div className="relative">
          <select
            id={`${uid}-district`}
            className={selectClassName}
            value={district}
            onChange={(event) => onDistrictChange(event.target.value)}
          >
            <option value="">Select district</option>
            {RWANDA_DISTRICTS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${uid}-sector`}>Sector</Label>
        <div className="relative">
          <select
            id={`${uid}-sector`}
            className={selectClassName}
            value={sectorValue}
            disabled={!district}
            onChange={(event) => onSectorChange(event.target.value)}
          >
            <option value="">
              {district ? 'Select sector' : 'Select district first'}
            </option>
            {sectors.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
        </div>
      </div>
    </div>
  );
}
