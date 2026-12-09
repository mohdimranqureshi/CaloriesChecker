export type FoodItem = {
  name: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type Confidence = 'low' | 'medium' | 'high';

export type Analysis = {
  dishName: string;
  items: FoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  confidence: Confidence;
  notes: string;
};

export type HistoryEntry = {
  id: string;
  createdAt: number;
  imageUri: string;
  analysis: Analysis;
};
