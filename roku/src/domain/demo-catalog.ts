export interface DemoTitle {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  overview: string;
}

const palette = [
  "0x253C63FF", "0x60334FFF", "0x31564FFF", "0x66452FFF", "0x343B68FF",
  "0x694044FF", "0x28566AFF", "0x57416DFF", "0x4C5530FF", "0x694E2FFF",
];

const titles = [
  ["Horizonte de Neón", "Ciencia ficción · 2025"],
  ["La última estación", "Drama · 2024"],
  ["Código Fantasma", "Suspenso · 2026"],
  ["Reino de Ceniza", "Fantasía · 2023"],
  ["Kilómetro Cero", "Acción · 2025"],
  ["Noche Carmesí", "Thriller · 2024"],
  ["Mar de Invierno", "Romance · 2022"],
  ["Órbita 9", "Ciencia ficción · 2025"],
  ["El jardín oculto", "Misterio · 2023"],
  ["Días de Acero", "Acción · 2026"],
  ["Ciudad Espejo", "Drama · 2024"],
  ["La señal", "Suspenso · 2025"],
  ["Bosque de Sombras", "Terror · 2022"],
  ["Amanecer Rojo", "Aventura · 2024"],
  ["Planeta Azul", "Documental · 2025"],
  ["Último Verano", "Romance · 2023"],
  ["Vértigo", "Acción · 2026"],
  ["Punto de Quiebre", "Drama · 2024"],
  ["La Corona", "Fantasía · 2025"],
  ["Frecuencia", "Misterio · 2022"],
  ["Luz de Luna", "Animación · 2023"],
  ["Destino Cero", "Ciencia ficción · 2026"],
  ["Cenizas del Norte", "Aventura · 2024"],
  ["El Archivo", "Suspenso · 2025"],
  ["Tierra Salvaje", "Documental · 2023"],
] as const;

export const demoCatalog: DemoTitle[] = titles.map((entry, index) => ({
  id: `demo-${index + 1}`,
  title: entry[0],
  subtitle: entry[1],
  accent: palette[index % palette.length],
  overview: "Contenido de demostración para validar el diseño, el movimiento del foco y la navegación con el control remoto. No representa una fuente de reproducción.",
}));
