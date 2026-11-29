/**
 * Solves A x = b with partial pivoting. Returns null for a singular system.
 * Matrices are row-major number arrays; the input is not preserved.
 */
export function solveLinearSystem(
  matrix: number[][],
  rhs: number[]
): number[] | null {
  const n = rhs.length;
  if (matrix.length !== n || matrix.some((row) => row.length !== n)) {
    throw new Error('Linear system dimensions are inconsistent.');
  }

  const a = matrix.map((row) => row.slice());
  const b = rhs.slice();

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let pivotAbs = Math.abs(a[col][col]);

    for (let row = col + 1; row < n; row += 1) {
      const candidate = Math.abs(a[row][col]);
      if (candidate > pivotAbs) {
        pivotAbs = candidate;
        pivotRow = row;
      }
    }

    if (pivotAbs < 1e-12) return null;

    if (pivotRow !== col) {
      const tmpRow = a[col];
      a[col] = a[pivotRow];
      a[pivotRow] = tmpRow;
      const tmpB = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tmpB;
    }

    const pivot = a[col][col];
    for (let row = col + 1; row < n; row += 1) {
      const factor = a[row][col] / pivot;
      if (factor === 0) continue;
      a[row][col] = 0;
      for (let k = col + 1; k < n; k += 1) {
        a[row][k] -= factor * a[col][k];
      }
      b[row] -= factor * b[col];
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row -= 1) {
    let sum = b[row];
    for (let col = row + 1; col < n; col += 1) {
      sum -= a[row][col] * x[col];
    }
    x[row] = sum / a[row][row];
    if (!Number.isFinite(x[row])) return null;
  }

  return x;
}
