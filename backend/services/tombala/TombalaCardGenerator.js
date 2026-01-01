/**
 * TombalaCardGenerator - Turkish Tombala card generation algorithm
 * Created: 2025-12-31
 * Purpose: Generate valid Tombala cards following Turkish rules
 *
 * Card Structure:
 * - 3 rows × 9 columns = 27 cells
 * - Each row has exactly 5 numbers (15 total per card)
 * - Column 0: numbers 1-9
 * - Column 1: numbers 10-19
 * - Column 2: numbers 20-29
 * - ...
 * - Column 8: numbers 80-90 (11 numbers)
 * - Numbers are sorted within columns (top to bottom)
 * - Empty cells are represented as null
 */

class TombalaCardGenerator {
  /**
   * Generate a valid Tombala card
   * @returns {(number|null)[][]} 3×9 grid with 15 numbers
   */
  static generateCard() {
    // Column number pools - create fresh arrays for each card generation
    const columns = [
      [...this.shuffleArray([1, 2, 3, 4, 5, 6, 7, 8, 9])],           // Column 0: 1-9
      [...this.shuffleArray([10, 11, 12, 13, 14, 15, 16, 17, 18, 19])], // Column 1: 10-19
      [...this.shuffleArray([20, 21, 22, 23, 24, 25, 26, 27, 28, 29])], // Column 2: 20-29
      [...this.shuffleArray([30, 31, 32, 33, 34, 35, 36, 37, 38, 39])], // Column 3: 30-39
      [...this.shuffleArray([40, 41, 42, 43, 44, 45, 46, 47, 48, 49])], // Column 4: 40-49
      [...this.shuffleArray([50, 51, 52, 53, 54, 55, 56, 57, 58, 59])], // Column 5: 50-59
      [...this.shuffleArray([60, 61, 62, 63, 64, 65, 66, 67, 68, 69])], // Column 6: 60-69
      [...this.shuffleArray([70, 71, 72, 73, 74, 75, 76, 77, 78, 79])], // Column 7: 70-79
      [...this.shuffleArray([80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90])] // Column 8: 80-90
    ];

    // Initialize empty card (3 rows × 9 columns)
    const card = [
      [null, null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null, null]
    ];

    // Track numbers per row (must be exactly 5)
    const numbersPerRow = [0, 0, 0];

    // Step 1: Assign 1-2 numbers per column, ensuring total is 15 and each row has 5
    // We need to distribute 15 numbers across 9 columns where each column has 1-3 numbers
    // and each row has exactly 5 numbers

    // Generate column distribution: how many numbers in each column (1, 2, or 3)
    // Total must equal 15
    let columnCounts = this.generateColumnDistribution();

    // Step 2: For each column, decide which rows get numbers
    for (let col = 0; col < 9; col++) {
      const count = columnCounts[col];
      const availableRows = [0, 1, 2].filter(row => numbersPerRow[row] < 5);

      // Only assign as many as we have available rows for
      const actualCount = Math.min(count, availableRows.length);
      if (actualCount === 0) continue;

      // Shuffle and pick rows
      const selectedRows = this.shuffleArray([...availableRows]).slice(0, actualCount);

      // Pick numbers from this column's pool
      const selectedNumbers = columns[col].slice(0, actualCount).sort((a, b) => a - b);
      // Remove used numbers from pool
      columns[col] = columns[col].slice(actualCount);

      // Sort selected rows so smaller numbers go to earlier rows
      selectedRows.sort((a, b) => a - b);

      // Assign numbers to rows
      for (let i = 0; i < actualCount; i++) {
        card[selectedRows[i]][col] = selectedNumbers[i];
        numbersPerRow[selectedRows[i]]++;
      }
    }

    // Step 3: Balance rows if needed (each must have exactly 5)
    this.balanceRows(card, numbersPerRow, columns);

    return card;
  }

  /**
   * Generate column distribution that sums to 15
   * Each column gets 1-3 numbers
   * @returns {number[]} Array of 9 counts
   */
  static generateColumnDistribution() {
    // Start with 1 number per column (9 total)
    const distribution = [1, 1, 1, 1, 1, 1, 1, 1, 1];
    let remaining = 15 - 9; // 6 more to distribute

    // Randomly add to columns (max 3 per column)
    const shuffledIndices = this.shuffleArray([0, 1, 2, 3, 4, 5, 6, 7, 8]);

    for (const idx of shuffledIndices) {
      if (remaining <= 0) break;
      const canAdd = Math.min(2, remaining); // Max 2 more (to reach 3)
      const toAdd = Math.floor(Math.random() * (canAdd + 1));
      distribution[idx] += toAdd;
      remaining -= toAdd;
    }

    // If still remaining, force add to columns that aren't at 3
    while (remaining > 0) {
      for (let i = 0; i < 9 && remaining > 0; i++) {
        if (distribution[i] < 3) {
          distribution[i]++;
          remaining--;
        }
      }
    }

    return distribution;
  }

  /**
   * Balance rows to ensure each has exactly 5 numbers
   * @param {(number|null)[][]} card - Card to balance
   * @param {number[]} numbersPerRow - Current count per row
   * @param {number[][]} columns - Remaining numbers in pools
   */
  static balanceRows(card, numbersPerRow, columns) {
    // Find rows with too many or too few numbers
    for (let row = 0; row < 3; row++) {
      while (numbersPerRow[row] > 5) {
        // Remove excess - find a column with number in this row and move to another row
        for (let col = 0; col < 9; col++) {
          if (card[row][col] !== null) {
            // Find another row that needs numbers
            const targetRow = numbersPerRow.findIndex((count, idx) => idx !== row && count < 5);
            if (targetRow !== -1 && card[targetRow][col] === null) {
              card[targetRow][col] = card[row][col];
              card[row][col] = null;
              numbersPerRow[row]--;
              numbersPerRow[targetRow]++;
              break;
            }
          }
        }
      }
    }

    // Add numbers to rows that have less than 5
    for (let row = 0; row < 3; row++) {
      while (numbersPerRow[row] < 5) {
        // Find a column without number in this row
        for (let col = 0; col < 9; col++) {
          if (card[row][col] === null && columns[col].length > 0) {
            card[row][col] = columns[col].shift();
            numbersPerRow[row]++;
            break;
          }
        }
      }
    }

    // Sort numbers within each column (ascending from top to bottom)
    for (let col = 0; col < 9; col++) {
      const colNumbers = [];
      const rowIndices = [];

      for (let row = 0; row < 3; row++) {
        if (card[row][col] !== null) {
          colNumbers.push(card[row][col]);
          rowIndices.push(row);
        }
      }

      colNumbers.sort((a, b) => a - b);
      rowIndices.sort((a, b) => a - b);

      for (let i = 0; i < colNumbers.length; i++) {
        card[rowIndices[i]][col] = colNumbers[i];
      }
    }
  }

  /**
   * Shuffle array using Fisher-Yates algorithm
   * @param {any[]} array - Array to shuffle
   * @returns {any[]} Shuffled array (new array)
   */
  static shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /**
   * Get all numbers from a card (flattened, excluding nulls)
   * @param {(number|null)[][]} card - Tombala card
   * @returns {number[]} All numbers on the card
   */
  static getCardNumbers(card) {
    return card.flat().filter(n => n !== null);
  }

  /**
   * Validate a card follows all rules
   * @param {(number|null)[][]} card - Card to validate
   * @returns {{ valid: boolean, errors: string[] }}
   */
  static validateCard(card) {
    const errors = [];

    // Check dimensions
    if (card.length !== 3) {
      errors.push('Card must have 3 rows');
    }

    for (let row = 0; row < 3; row++) {
      if (card[row].length !== 9) {
        errors.push(`Row ${row} must have 9 columns`);
      }

      // Check 5 numbers per row
      const rowNumbers = card[row].filter(n => n !== null);
      if (rowNumbers.length !== 5) {
        errors.push(`Row ${row} must have exactly 5 numbers, has ${rowNumbers.length}`);
      }
    }

    // Check total of 15 numbers
    const allNumbers = this.getCardNumbers(card);
    if (allNumbers.length !== 15) {
      errors.push(`Card must have 15 numbers, has ${allNumbers.length}`);
    }

    // Check numbers are in valid range 1-90
    for (const num of allNumbers) {
      if (num < 1 || num > 90) {
        errors.push(`Invalid number ${num}, must be 1-90`);
      }
    }

    // Check column constraints
    for (let col = 0; col < 9; col++) {
      const colNumbers = [card[0][col], card[1][col], card[2][col]].filter(n => n !== null);

      // Check column has at least 1 number
      if (colNumbers.length === 0) {
        errors.push(`Column ${col} must have at least 1 number`);
      }

      // Check numbers are in correct range for column
      const minVal = col === 0 ? 1 : col * 10;
      const maxVal = col === 8 ? 90 : (col + 1) * 10 - 1;

      for (const num of colNumbers) {
        if (num < minVal || num > maxVal) {
          errors.push(`Number ${num} is in wrong column ${col} (expected ${minVal}-${maxVal})`);
        }
      }
    }

    // Check for duplicates
    const uniqueNumbers = new Set(allNumbers);
    if (uniqueNumbers.size !== allNumbers.length) {
      errors.push('Card contains duplicate numbers');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Check if a row is complete (Çinko)
   * @param {(number|null)[]} row - Single row from card
   * @param {number[]} markedNumbers - Marked numbers
   * @returns {boolean}
   */
  static isRowComplete(row, markedNumbers) {
    const rowNumbers = row.filter(n => n !== null);
    return rowNumbers.every(n => markedNumbers.includes(n));
  }

  /**
   * Check for Çinko (one complete row)
   * @param {(number|null)[][]} card - Player's card
   * @param {number[]} markedNumbers - Marked numbers
   * @returns {{ hasCinko: boolean, completedRow?: number }}
   */
  static checkCinko(card, markedNumbers) {
    for (let row = 0; row < 3; row++) {
      if (this.isRowComplete(card[row], markedNumbers)) {
        return { hasCinko: true, completedRow: row };
      }
    }
    return { hasCinko: false };
  }

  /**
   * Check for İki Çinko (two complete rows)
   * @param {(number|null)[][]} card - Player's card
   * @param {number[]} markedNumbers - Marked numbers
   * @returns {{ hasIkiCinko: boolean, completedRows?: number[] }}
   */
  static checkIkiCinko(card, markedNumbers) {
    const completedRows = [];

    for (let row = 0; row < 3; row++) {
      if (this.isRowComplete(card[row], markedNumbers)) {
        completedRows.push(row);
      }
    }

    if (completedRows.length >= 2) {
      return { hasIkiCinko: true, completedRows };
    }
    return { hasIkiCinko: false };
  }

  /**
   * Check for Tombala (all three rows complete)
   * @param {(number|null)[][]} card - Player's card
   * @param {number[]} markedNumbers - Marked numbers
   * @returns {{ hasTombala: boolean }}
   */
  static checkTombala(card, markedNumbers) {
    for (let row = 0; row < 3; row++) {
      if (!this.isRowComplete(card[row], markedNumbers)) {
        return { hasTombala: false };
      }
    }
    return { hasTombala: true };
  }

  /**
   * Get numbers that match between card and drawn numbers
   * @param {(number|null)[][]} card - Player's card
   * @param {number[]} drawnNumbers - All drawn numbers
   * @returns {number[]} Numbers that are on card AND drawn
   */
  static getMatchingNumbers(card, drawnNumbers) {
    const cardNumbers = this.getCardNumbers(card);
    return cardNumbers.filter(n => drawnNumbers.includes(n));
  }

  /**
   * Count completed rows
   * @param {(number|null)[][]} card - Player's card
   * @param {number[]} markedNumbers - Marked numbers
   * @returns {number} 0, 1, 2, or 3
   */
  static countCompletedRows(card, markedNumbers) {
    let count = 0;
    for (let row = 0; row < 3; row++) {
      if (this.isRowComplete(card[row], markedNumbers)) {
        count++;
      }
    }
    return count;
  }
}

module.exports = TombalaCardGenerator;
