interface Recipe {
  id: string;
  name: string;
  protein: number;
  calories: number;
  prepTime: string;
  ingredients: string[];
  instructions: string;
}

export const recipes: Recipe[] = [
  {
    id: "1",
    name: "Grilled Chicken & Quinoa Bowl",
    protein: 45,
    calories: 520,
    prepTime: "25 min",
    ingredients: ["200g chicken breast", "1 cup quinoa", "Mixed vegetables", "Olive oil", "Lemon"],
    instructions: "1. Cook quinoa according to package. 2. Grill seasoned chicken breast. 3. Sauté vegetables. 4. Combine and drizzle with olive oil and lemon."
  },
  {
    id: "2",
    name: "Greek Yogurt Protein Bowl",
    protein: 30,
    calories: 350,
    prepTime: "5 min",
    ingredients: ["300g Greek yogurt", "1 scoop protein powder", "Berries", "Almonds", "Honey"],
    instructions: "1. Mix Greek yogurt with protein powder. 2. Top with fresh berries and almonds. 3. Drizzle with honey."
  },
  {
    id: "3",
    name: "Salmon & Sweet Potato",
    protein: 38,
    calories: 480,
    prepTime: "30 min",
    ingredients: ["180g salmon fillet", "1 large sweet potato", "Asparagus", "Garlic", "Herbs"],
    instructions: "1. Bake sweet potato at 200°C. 2. Pan-sear salmon with garlic. 3. Steam asparagus. 4. Season and serve."
  },
  {
    id: "4",
    name: "Protein Smoothie Bowl",
    protein: 35,
    calories: 400,
    prepTime: "10 min",
    ingredients: ["2 scoops protein powder", "Banana", "Spinach", "Almond milk", "Granola"],
    instructions: "1. Blend protein powder, banana, spinach with almond milk. 2. Pour into bowl. 3. Top with granola and fresh fruit."
  },
  {
    id: "5",
    name: "Turkey & Veggie Stir-Fry",
    protein: 40,
    calories: 450,
    prepTime: "20 min",
    ingredients: ["200g ground turkey", "Mixed vegetables", "Brown rice", "Soy sauce", "Ginger"],
    instructions: "1. Cook brown rice. 2. Stir-fry turkey with vegetables. 3. Add soy sauce and ginger. 4. Serve over rice."
  },
  {
    id: "6",
    name: "Egg White Omelette",
    protein: 25,
    calories: 250,
    prepTime: "10 min",
    ingredients: ["6 egg whites", "Spinach", "Mushrooms", "Tomatoes", "Low-fat cheese"],
    instructions: "1. Whisk egg whites. 2. Pour into hot pan. 3. Add vegetables and cheese. 4. Fold and serve."
  }
];

