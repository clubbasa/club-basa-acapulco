'use client';
import type { Flavor } from '@/lib/flavors';

type Props = { flavors: Flavor[]; name: string; value: string; onChange: (id: string) => void };

export function FlavorPicker({ flavors, name, value, onChange }: Props) {
  return (
    <fieldset className="mt-6">
      <legend className="mb-2 text-sm font-bold">Elige tu sabor</legend>
      <div className="flex flex-wrap gap-2">
        {flavors.map((flavor) => (
          <label key={flavor.id} className="cursor-pointer">
            <input type="radio" name={name} value={flavor.id} checked={value === flavor.id} onChange={() => onChange(flavor.id)} className="peer sr-only" />
            <span className="block rounded-full border px-4 py-2 text-sm font-bold peer-checked:border-toast peer-checked:bg-toast peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-mint peer-focus-visible:ring-offset-2">{flavor.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
