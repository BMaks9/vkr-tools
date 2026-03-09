/**
 * Упрощённый метод анализа иерархий (Саати).
 * Вычисляет веса критериев по матрице попарных сравнений.
 *
 * @param matrix - квадратная матрица попарных сравнений (n×n)
 * @returns weights - нормализованный вектор весов, cr - отношение согласованности, consistent - согласована ли матрица
 */
export function calculateAhpWeights(matrix: number[][]): {
  weights: number[];
  cr: number;
  consistent: boolean;
} {
  const n = matrix.length;
  if (n === 0) return { weights: [], cr: 0, consistent: true };
  if (n === 1) return { weights: [1], cr: 0, consistent: true };

  // Шаг 1: Среднее геометрическое каждой строки
  const geoMeans = matrix.map((row) => {
    const product = row.reduce((acc, val) => acc * val, 1);
    return Math.pow(product, 1 / n);
  });

  // Шаг 2: Нормализация
  const sum = geoMeans.reduce((acc, val) => acc + val, 0);
  const weights = geoMeans.map((gm) => gm / sum);

  // Шаг 3: Отношение согласованности (CR)
  // λmax = сумма (сумма_столбца[j] * вес[j])
  const colSums: number[] = [];
  for (let j = 0; j < n; j++) {
    let colSum = 0;
    for (let i = 0; i < n; i++) {
      colSum += matrix[i][j];
    }
    colSums.push(colSum);
  }

  const lambdaMax = colSums.reduce((acc, cs, j) => acc + cs * weights[j], 0);
  const ci = (lambdaMax - n) / (n - 1);

  // Таблица случайных индексов согласованности
  const riTable: Record<number, number> = {
    1: 0,
    2: 0,
    3: 0.58,
    4: 0.9,
    5: 1.12,
    6: 1.24,
    7: 1.32,
    8: 1.41,
    9: 1.45,
    10: 1.49,
  };
  const ri = riTable[n] ?? 1.49;
  const cr = ri === 0 ? 0 : ci / ri;

  return { weights, cr, consistent: cr < 0.1 };
}

/**
 * Метод базового критерия.
 * Нормализует относительные значения важности критериев.
 *
 * @param values - массив значений важности (базовый критерий = 1, остальные от 0 до 1)
 * @returns нормализованный вектор весов
 */
export function calculateBaseWeights(values: number[]): number[] {
  const sum = values.reduce((acc, val) => acc + val, 0);
  if (sum === 0) return values.map(() => 1 / values.length);
  return values.map((v) => v / sum);
}
