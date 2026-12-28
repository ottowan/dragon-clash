// Same order as Heroes and the elements on the server.
export const heroes = [
  { key: "fire", name: "Ember", element: "ไฟ" },
  { key: "water", name: "Marin", element: "น้ำ" },
  { key: "earth", name: "Sylvan", element: "ดิน" },
  { key: "wind", name: "Zephyr", element: "ลม" },
  { key: "light", name: "Sol", element: "แสง" },
  { key: "dark", name: "Nyx", element: "มืด" },
] as const;
export const face = (hero: number) => `/heroes/${heroes[hero].key}-face.webp`;
export const icon = (element: number) => `/tiles/${heroes[element].key}.webp`;
