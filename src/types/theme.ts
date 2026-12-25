export interface DarkColorOverrides {
  primary?: string;
  secondary?: string;
  destructive?: string;
  muted?: string;
  accent?: string;
  foreground?: string;
  background?: string;
  card?: string;
  cardForeground?: string;
  popover?: string;
  popoverForeground?: string;
  border?: string;
  input?: string;
  ring?: string;
  chartOne?: string;
  chartTwo?: string;
  chartThree?: string;
  chartFour?: string;
  chartFive?: string;
  glassBg?: string;
  glassBorder?: string;
}

export interface ColorPalette {
  id: number;
  name: string;
  primary: string;
  secondary: string;
  destructive: string;
  muted: string;
  accent: string;
  foreground: string;
  background: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  border: string;
  input: string;
  ring: string;
  chartOne: string;
  chartTwo: string;
  chartThree: string;
  chartFour: string;
  chartFive: string;
  glassBg: string;
  glassBorder: string;
  darkColors?: DarkColorOverrides | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ColorPaletteFormData {
  name: string;
  primary: string;
  secondary: string;
  destructive: string;
  muted: string;
  accent: string;
  foreground: string;
  background: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  border: string;
  input: string;
  ring: string;
  chartOne: string;
  chartTwo: string;
  chartThree: string;
  chartFour: string;
  chartFive: string;
  glassBg: string;
  glassBorder: string;
  darkColors?: DarkColorOverrides | null;
}

export const DEFAULT_PALETTE: ColorPaletteFormData = {
  name: 'Warm Monochrome Minimalist',
  primary: '#111111',
  secondary: '#F4F3F0',
  destructive: '#9F2F2D',
  muted: '#F7F6F3',
  accent: '#EAEAEA',
  foreground: '#111111',
  background: '#FBFBFA',
  card: '#FFFFFF',
  cardForeground: '#111111',
  popover: '#FFFFFF',
  popoverForeground: '#111111',
  border: '#EAEAEA',
  input: '#E5E5E3',
  ring: '#111111',
  chartOne: '#111111',
  chartTwo: '#1F6C9F',
  chartThree: '#346538',
  chartFour: '#956400',
  chartFive: '#9F2F2D',
  glassBg: '#FFFFFF',
  glassBorder: '#EAEAEA',
};
