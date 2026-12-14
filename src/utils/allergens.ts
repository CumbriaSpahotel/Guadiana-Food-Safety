export interface Allergen {
  code: number;
  name: string;
  nameEn: string;
}

export const ALLERGENS_LIST: Allergen[] = [
  { code: 1, name: 'Pescado', nameEn: 'Fish' },
  { code: 2, name: 'Frutos secos', nameEn: 'Tree nuts' },
  { code: 3, name: 'Lácteos', nameEn: 'Dairy' },
  { code: 4, name: 'Moluscos', nameEn: 'Molluscs' },
  { code: 5, name: 'Gluten', nameEn: 'Gluten' },
  { code: 6, name: 'Crustáceos', nameEn: 'Crustaceans' },
  { code: 7, name: 'Huevos', nameEn: 'Eggs' },
  { code: 8, name: 'Cacahuetes', nameEn: 'Peanuts' },
  { code: 9, name: 'Soja', nameEn: 'Soy' },
  { code: 10, name: 'Apio', nameEn: 'Celery' },
  { code: 11, name: 'Mostaza', nameEn: 'Mustard' },
  { code: 12, name: 'Sésamo', nameEn: 'Sesame' },
  { code: 13, name: 'Altramuz', nameEn: 'Lupin' },
  { code: 14, name: 'Sulfitos', nameEn: 'Sulphites' }
];

export const ALLERGEN_MAP: Record<number, string> = ALLERGENS_LIST.reduce((acc, curr) => {
  acc[curr.code] = curr.name;
  return acc;
}, {} as Record<number, string>);

export const ALLERGEN_MAP_EN: Record<number, string> = ALLERGENS_LIST.reduce((acc, curr) => {
  acc[curr.code] = curr.nameEn;
  return acc;
}, {} as Record<number, string>);

/**
 * Parses allergen codes from a string (accepting separators like commas, slashes, spaces,
 * text like "ó" or parentheses) and returns a unique, sorted array of numbers from 1 to 14.
 */
export const parseAllergenCodes = (codesStr: string | null): number[] => {
  if (!codesStr) return [];
  
  // Extract all sequences of digits from the string
  const matches = codesStr.match(/\d+/g);
  if (!matches) return [];
  
  const parsed = matches
    .map(val => parseInt(val, 10))
    .filter(num => num >= 1 && num <= 14);
    
  // Return unique sorted numbers
  return Array.from(new Set(parsed)).sort((a, b) => a - b);
};
