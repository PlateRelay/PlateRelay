/* Bambu model ids (what printers and slices report) by model name, for mock data written with model names. */
const IDS: Record<string, string> = {
  "Bambu Lab X1 Carbon": "BL-P001",
  "Bambu Lab X1C": "BL-P001",
  "Bambu Lab X1": "BL-P002",
  "Bambu Lab X1E": "C13",
  "Bambu Lab P1P": "C11",
  "Bambu Lab P1S": "C12",
  "Bambu Lab P2S": "N7",
  "Bambu Lab A1": "N2S",
  "Bambu Lab A1 mini": "N1",
  "Bambu Lab H2D": "O1D",
  "Bambu Lab H2S": "O1S",
  "Bambu Lab H2C": "O1C2",
  "Bambu Lab X2D": "N6",
};

export const modelIdOf = (modelName: string | null | undefined): string | null => (modelName ? (IDS[modelName] ?? modelName.split(" ").pop() ?? null) : null);
