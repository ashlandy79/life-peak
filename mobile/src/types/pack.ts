export type PackOpeningStageType =
  | 'SEALED'
  | 'PULLING'
  | 'TEARING'
  | 'EMERGING'
  | 'REVEALED';

export interface PackDefinition {
  id: string;
  seriesId: string;
  title: string;
  subtitle: string;
  description: string;
  sealedImage: any;
  openedImage?: any;
  stripImage?: any;
  totalCards: number;
  availableDraws: number;
  dailyQuote?: string;
  tag?: string;
  openingMode: 'single';
  packType: 'daily';
}
